// device-modal.js — экран расширенного управления устройством.

const modal = document.getElementById("modal");
const modalContent = document.getElementById("modal-content");
const modalCloseBtn = modal.querySelector(".modal__close");
modalCloseBtn.innerHTML = icon("x", { size: 20, strokeWidth: 2.4 });

// Закрытие по клику на крестик или оверлей.
modal.addEventListener("click", (e) => {
  if (e.target.closest("[data-close]")) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modal.hasAttribute("hidden")) closeModal();
});

function closeModal() {
  modal.setAttribute("hidden", "");
  modalContent.innerHTML = "";
}

async function openDeviceModal(deviceId) {
  let device = STATE.devices.find((d) => d.id === deviceId);
  if (!device) return;
  renderModal(device);
  modal.removeAttribute("hidden");

  try {
    const fresh = await getDevice(deviceId);
    device = { ...device, ...fresh };
    const idx = STATE.devices.findIndex((d) => d.id === deviceId);
    if (idx >= 0) STATE.devices[idx] = device;
    renderModal(device);
  } catch {
    /* мягко — оставляем уже отрисованное */
  }
}

function renderModal(device) {
  const onOff = device.capabilities?.find((c) => c.type === "devices.capabilities.on_off");
  const isOn = onOff?.state?.value === true;
  const online = !device.state || device.state === "online";
  const typeLabel = getDeviceTypeLabel(device.type);

  modalContent.innerHTML = `
    <div class="modal__head">
      <div class="modal__icon ${isOn && online ? "is-on" : ""}">${getDeviceIcon(device.type, { size: 44, strokeWidth: 1.6 })}</div>
      <div class="modal__name">${escapeHtml(device.name || "Устройство")}</div>
      <div class="modal__sub">${escapeHtml(typeLabel)}</div>
      ${!online ? `<div class="modal__offline">${icon("wifiOff", { size: 14, strokeWidth: 2.2 })}<span>Не в сети</span></div>` : ""}
    </div>
    <div id="caps" class="${!online ? "is-disabled" : ""}"></div>
    <div id="props"></div>
  `;
  const caps = modalContent.querySelector("#caps");
  const props = modalContent.querySelector("#props");

  // Группируем capabilities по логическим блокам для аккуратного UI.
  const groups = groupCapabilities(device.capabilities || [], device);
  for (const node of groups) caps.appendChild(node);

  // Свойства
  const propList = (device.properties || []).filter((p) => p.state?.value != null);
  if (propList.length) {
    const wrap = document.createElement("div");
    wrap.className = "props";
    for (const p of propList) wrap.appendChild(renderProperty(p));
    props.appendChild(wrap);
  }
}

// Группировка: on_off отдельно сверху, остальные по типу.
function groupCapabilities(caps, device) {
  const result = [];
  const order = [
    "devices.capabilities.on_off",
    "devices.capabilities.color_setting",
    "devices.capabilities.range",
    "devices.capabilities.mode",
    "devices.capabilities.toggle",
  ];
  const sorted = [...caps].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  for (const c of sorted) {
    const node = renderCapability(c, device);
    if (node) result.push(node);
  }
  return result;
}

function renderCapability(cap, device) {
  switch (cap.type) {
    case "devices.capabilities.on_off":        return capOnOff(cap);
    case "devices.capabilities.range":         return capRange(cap, device);
    case "devices.capabilities.color_setting": return capColor(cap);
    case "devices.capabilities.mode":          return capMode(cap);
    case "devices.capabilities.toggle":        return capToggle(cap, device);
    default: return null;
  }
}

// === on_off ===
function capOnOff(cap) {
  const value = cap.state?.value === true;
  const block = blockEl("Питание", icon("power", { size: 16, strokeWidth: 2 }));
  const row = rowEl();
  row.appendChild(textEl(value ? "Включено" : "Выключено", "cap-block__value"));
  row.appendChild(switchEl(value, async (v) => {
    await sendAndRefresh(cap, "on", v);
  }));
  block.appendChild(row);
  return block;
}

// === range (яркость, громкость, температура, канал…) ===
function capRange(cap, device) {
  const instance = cap.parameters?.instance || cap.state?.instance || "value";

  // Для канала ТВ — отдельный UI с цифровым набором.
  if (instance === "channel" && device && isMediaDevice(device.type)) {
    return capChannelPad(cap);
  }

  const label = rangeLabel(instance);
  const iconName = rangeIcon(instance);
  const block = blockEl(label, iconName ? icon(iconName, { size: 16 }) : "");

  const range = cap.parameters?.range || {};
  const min = range.min ?? 0;
  const max = range.max ?? 100;
  const step = range.precision || 1;
  const value = cap.state?.value ?? min;
  const unit = rangeUnit(cap.parameters?.unit, instance);

  // Громкость медиа — слайдер + −/+ кнопки.
  if (instance === "volume" && device && isMediaDevice(device.type)) {
    const row = document.createElement("div");
    row.className = "cap-block__row";
    row.innerHTML = `<span class="cap-block__value" data-val>${formatRangeValue(value, unit)}</span>`;
    block.appendChild(row);

    const slider = makeSlider(min, max, step, value, (v) => {
      row.querySelector("[data-val]").textContent = formatRangeValue(v, unit);
    }, async (v) => {
      await sendAndRefresh(cap, instance, Number(v));
    });
    block.appendChild(slider);

    const btnRow = document.createElement("div");
    btnRow.className = "remote-row";
    btnRow.innerHTML = `
      <button type="button" class="remote-btn" data-action="vol-down" title="Тише">${icon("volumeDown", { size: 22 })}</button>
      <button type="button" class="remote-btn" data-action="vol-up" title="Громче">${icon("volumeUp", { size: 22 })}</button>
    `;
    btnRow.querySelector('[data-action="vol-down"]').addEventListener("click", async () => {
      await sendAndRefresh(cap, instance, -1, true);
    });
    btnRow.querySelector('[data-action="vol-up"]').addEventListener("click", async () => {
      await sendAndRefresh(cap, instance, 1, true);
    });
    block.appendChild(btnRow);
    return block;
  }

  // Обычный слайдер для яркости / температуры / влажности.
  const row = document.createElement("div");
  row.className = "cap-block__row";
  row.innerHTML = `<span class="cap-block__value" data-val>${formatRangeValue(value, unit)}</span>`;
  block.appendChild(row);
  block.appendChild(makeSlider(min, max, step, value, (v) => {
    row.querySelector("[data-val]").textContent = formatRangeValue(v, unit);
  }, async (v) => {
    await sendAndRefresh(cap, instance, Number(v));
  }));
  return block;
}

// === Цифровой пад каналов как на пульте ТВ ===
function capChannelPad(cap) {
  const block = blockEl("Канал", icon("tv", { size: 16 }));
  const current = cap.state?.value ?? "—";

  const display = document.createElement("div");
  display.className = "channel-display";
  display.innerHTML = `
    <span class="channel-display__label">Канал</span>
    <span class="channel-display__value" data-channel>${current}</span>
  `;
  block.appendChild(display);

  const pad = document.createElement("div");
  pad.className = "numpad";

  let buffer = "";
  let bufferTimer = null;

  const commitBuffer = async () => {
    if (!buffer) return;
    const num = Number(buffer);
    buffer = "";
    await sendAndRefresh(cap, "channel", num);
  };

  const onDigit = (d) => {
    if (bufferTimer) clearTimeout(bufferTimer);
    buffer += d;
    display.querySelector("[data-channel]").textContent = buffer;
    bufferTimer = setTimeout(commitBuffer, 1500);
  };

  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (const d of digits) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "numpad-btn";
    btn.textContent = String(d);
    btn.addEventListener("click", () => onDigit(String(d)));
    pad.appendChild(btn);
  }

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "numpad-btn numpad-btn--secondary";
  cancelBtn.innerHTML = icon("x", { size: 18 });
  cancelBtn.title = "Сбросить ввод";
  cancelBtn.addEventListener("click", () => {
    if (bufferTimer) clearTimeout(bufferTimer);
    buffer = "";
    display.querySelector("[data-channel]").textContent = cap.state?.value ?? "—";
  });
  pad.appendChild(cancelBtn);

  const zeroBtn = document.createElement("button");
  zeroBtn.type = "button";
  zeroBtn.className = "numpad-btn";
  zeroBtn.textContent = "0";
  zeroBtn.addEventListener("click", () => onDigit("0"));
  pad.appendChild(zeroBtn);

  const okBtn = document.createElement("button");
  okBtn.type = "button";
  okBtn.className = "numpad-btn numpad-btn--accent";
  okBtn.innerHTML = icon("check", { size: 18 });
  okBtn.title = "Перейти";
  okBtn.addEventListener("click", () => {
    if (bufferTimer) clearTimeout(bufferTimer);
    commitBuffer();
  });
  pad.appendChild(okBtn);

  block.appendChild(pad);

  const chRow = document.createElement("div");
  chRow.className = "remote-row";
  chRow.innerHTML = `
    <button type="button" class="remote-btn" data-action="ch-down" title="Канал ниже">${icon("arrowDown", { size: 20 })}</button>
    <button type="button" class="remote-btn" data-action="ch-up" title="Канал выше">${icon("arrowUp", { size: 20 })}</button>
  `;
  chRow.querySelector('[data-action="ch-down"]').addEventListener("click", async () => {
    await sendAndRefresh(cap, "channel", -1, true);
  });
  chRow.querySelector('[data-action="ch-up"]').addEventListener("click", async () => {
    await sendAndRefresh(cap, "channel", 1, true);
  });
  block.appendChild(chRow);

  return block;
}

function makeSlider(min, max, step, value, onInput, onChange) {
  const slider = document.createElement("input");
  slider.type = "range";
  slider.className = "range-slider";
  slider.min = min;
  slider.max = max;
  slider.step = step;
  slider.value = value;
  slider.addEventListener("input", () => onInput(slider.value));
  slider.addEventListener("change", () => onChange(slider.value));
  return slider;
}

function formatRangeValue(value, unit) {
  return `${value}${unit}`;
}

// === color_setting ===
function capColor(cap) {
  const block = blockEl("Цвет и свет", icon("sun", { size: 16, strokeWidth: 2 }));
  const state = cap.state || {};
  const params = cap.parameters || {};

  // RGB / HSV picker
  if (params.color_model === "rgb" || params.color_model === "hsv") {
    const row = rowEl();
    row.appendChild(textEl("Цвет", "cap-block__sublabel"));
    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.className = "color-input";
    colorInput.value = currentRgbHex(state, params);
    colorInput.addEventListener("change", async () => {
      const value = params.color_model === "rgb" ? hexToInt(colorInput.value) : hexToHsv(colorInput.value);
      await sendAndRefresh(cap, params.color_model, value);
    });
    row.appendChild(colorInput);
    block.appendChild(row);
  }

  // Температура цвета
  if (params.temperature_k) {
    const sub = document.createElement("div");
    sub.className = "cap-sub";
    sub.innerHTML = `<div class="cap-sub__label">Температура свечения</div>`;
    const cur = state.instance === "temperature_k" ? state.value : params.temperature_k.min;
    const valDisplay = document.createElement("span");
    valDisplay.className = "cap-block__value";
    valDisplay.textContent = `${cur} K`;
    const slider = document.createElement("input");
    slider.type = "range";
    slider.className = "range-slider";
    slider.min = params.temperature_k.min;
    slider.max = params.temperature_k.max;
    slider.step = 100;
    slider.value = cur;
    slider.addEventListener("input", () => (valDisplay.textContent = `${slider.value} K`));
    slider.addEventListener("change", async () => {
      await sendAndRefresh(cap, "temperature_k", Number(slider.value));
    });
    sub.appendChild(valDisplay);
    sub.appendChild(slider);
    block.appendChild(sub);
  }

  // Сцены
  const sceneParam = params.color_scene;
  if (sceneParam?.scenes?.length) {
    const sub = document.createElement("div");
    sub.className = "cap-sub";
    sub.innerHTML = `<div class="cap-sub__label">Сцена</div>`;
    const chips = document.createElement("div");
    chips.className = "mode-chips";
    for (const sc of sceneParam.scenes) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "mode-chip";
      chip.textContent = humanizeScene(sc.id);
      if (state.instance === "scene" && state.value?.id === sc.id) chip.classList.add("is-active");
      chip.addEventListener("click", async () => {
        await sendAndRefresh(cap, "scene", { id: sc.id });
      });
      chips.appendChild(chip);
    }
    sub.appendChild(chips);
    block.appendChild(sub);
  }

  return block;
}

// === mode ===
function capMode(cap) {
  const instance = cap.parameters?.instance || cap.state?.instance;
  const block = blockEl(modeLabel(instance), icon(modeIcon(instance), { size: 16, strokeWidth: 2 }));
  const modes = cap.parameters?.modes || [];
  const current = cap.state?.value;
  const chips = document.createElement("div");
  chips.className = "mode-chips";
  for (const m of modes) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "mode-chip";
    chip.textContent = humanizeMode(m.value);
    if (current === m.value) chip.classList.add("is-active");
    chip.addEventListener("click", async () => {
      await sendAndRefresh(cap, instance, m.value);
    });
    chips.appendChild(chip);
  }
  block.appendChild(chips);
  return block;
}

// === toggle ===
function capToggle(cap, device) {
  const instance = cap.parameters?.instance || cap.state?.instance;
  const value = cap.state?.value === true;

  // На медиа-устройствах mute и pause рисуем как кнопки пульта.
  if (device && isMediaDevice(device.type) && (instance === "mute" || instance === "pause")) {
    const block = blockEl(toggleLabel(instance), icon(instance === "mute" ? "volumeMute" : "pause", { size: 16 }));
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "remote-pill" + (value ? " is-active" : "");
    btn.innerHTML = `${icon(instance === "mute" ? "volumeMute" : "pause", { size: 18 })} <span>${value ? "Включено" : "Выключено"}</span>`;
    btn.addEventListener("click", async () => {
      await sendAndRefresh(cap, instance, !value);
    });
    block.appendChild(btn);
    return block;
  }

  const block = blockEl(toggleLabel(instance), icon("toggleSwitch", { size: 16 }));
  const row = rowEl();
  row.appendChild(textEl(value ? "Включено" : "Выключено", "cap-block__value"));
  row.appendChild(switchEl(value, async (v) => {
    await sendAndRefresh(cap, instance, v);
  }));
  block.appendChild(row);
  return block;
}

// === Свойства (датчики) ===
function renderProperty(prop) {
  const el = document.createElement("div");
  el.className = "prop";
  const instance = prop.parameters?.instance || prop.state?.instance;
  const unit = prop.parameters?.unit || "";
  const value = prop.state?.value;
  el.innerHTML = `
    <div class="prop__label">${escapeHtml(propLabel(instance))}</div>
    <div class="prop__value">${escapeHtml(formatPropValue(value, unit))}</div>`;
  return el;
}

// === Отправка команды + локальное обновление ===
async function sendAndRefresh(cap, instance, value, relative = false) {
  const device = currentDeviceFromCap(cap);
  if (!device) return;
  try {
    const state = relative ? { instance, value, relative: true } : { instance, value };
    const res = await apiFetch("/devices/actions", {
      method: "POST",
      body: JSON.stringify({
        devices: [{ id: device.id, actions: [{ type: cap.type, state }] }],
      }),
    });
    const status = res?.devices?.[0]?.capabilities?.[0]?.state?.action_result?.status;
    if (status && status !== "DONE") {
      throw new Error(res.devices[0].capabilities[0].state.action_result.error_message || "Команда не выполнена");
    }
    if (!relative) cap.state = { instance, value };
    renderModal(device);
    setTimeout(async () => {
      try {
        const fresh = await getDevice(device.id);
        Object.assign(device, fresh);
        if (!modal.hasAttribute("hidden")) renderModal(device);
      } catch {}
    }, 900);
  } catch (e) {
    toast(e.message, true);
  }
}

function currentDeviceFromCap(cap) {
  return STATE.devices.find((d) => d.capabilities?.includes(cap));
}

// === Хелперы UI ===
function blockEl(labelText, iconHtml = "") {
  const el = document.createElement("div");
  el.className = "cap-block";
  el.innerHTML = `<div class="cap-block__label">${iconHtml ? `<span class="cap-block__icon">${iconHtml}</span>` : ""}<span>${escapeHtml(labelText)}</span></div>`;
  return el;
}
function rowEl() {
  const r = document.createElement("div");
  r.className = "cap-block__row";
  return r;
}
function textEl(text, className = "") {
  const el = document.createElement("span");
  if (className) el.className = className;
  el.textContent = text;
  return el;
}
function switchEl(checked, onChange) {
  const label = document.createElement("label");
  label.className = "switch";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  const slider = document.createElement("span");
  slider.className = "switch__slider";
  label.appendChild(input);
  label.appendChild(slider);
  return label;
}

// === Конвертация цветов ===
function currentRgbHex(state, params) {
  if (state.instance === "rgb" && typeof state.value === "number") {
    return "#" + state.value.toString(16).padStart(6, "0");
  }
  if (state.instance === "hsv" && state.value) {
    return hsvToHex(state.value.h, state.value.s, state.value.v);
  }
  return "#ffffff";
}
function hexToInt(hex) { return parseInt(hex.replace("#", ""), 16); }
function hexToHsv(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h;
  if (d === 0) h = 0;
  else if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h = Math.round(h * 60); if (h < 0) h += 360;
  const s = max === 0 ? 0 : Math.round((d / max) * 100);
  const v = Math.round(max * 100);
  return { h, s, v };
}
function hsvToHex(h, s, v) {
  s = s / 100; v = v / 100;
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, "0");
  return "#" + toHex(r) + toHex(g) + toHex(b);
}

// === Подписи ===
function rangeLabel(instance) {
  return ({
    brightness: "Яркость",
    volume: "Громкость",
    channel: "Канал",
    temperature: "Температура",
    humidity: "Влажность",
    open: "Положение",
  })[instance] || instance || "Значение";
}
function rangeIcon(instance) {
  return ({
    brightness: "sun",
    volume: "radio",
    channel: "tv",
    temperature: "thermometer",
    humidity: "droplet",
    open: "blinds",
  })[instance] || "";
}
function rangeUnit(unit, instance) {
  if (!unit) {
    if (["brightness", "volume", "humidity", "open"].includes(instance)) return " %";
    if (instance === "temperature") return "°";
    return "";
  }
  if (unit.includes("percent")) return " %";
  if (unit.includes("celsius")) return "°";
  if (unit.includes("kelvin")) return " K";
  return "";
}
function modeLabel(instance) {
  return ({
    thermostat: "Режим",
    fan_speed: "Скорость вентилятора",
    swing: "Колебание",
    program: "Программа",
    input_source: "Источник",
    cleanup_mode: "Уборка",
    work_speed: "Мощность",
    dishwashing: "Программа мойки",
    coffee_mode: "Режим кофе",
    tea_mode: "Режим чая",
    heat: "Подогрев",
  })[instance] || "Режим";
}
function modeIcon(instance) {
  return ({
    thermostat: "thermometer",
    fan_speed: "fan",
    swing: "wind",
    program: "settings",
    input_source: "tv",
    work_speed: "activity",
    coffee_mode: "coffee",
    tea_mode: "coffee",
  })[instance] || "settings";
}
function toggleLabel(instance) {
  return ({
    backlight: "Подсветка",
    mute: "Без звука",
    ionization: "Ионизация",
    oscillation: "Качание",
    pause: "Пауза",
    controls_locked: "Блокировка управления",
    keep_warm: "Подогрев",
  })[instance] || instance || "Переключатель";
}
function humanizeMode(value) {
  return ({
    heat: "Нагрев", cool: "Охлаждение", auto: "Авто", dry: "Осушение",
    fan_only: "Только вентилятор", eco: "Эко", preheat: "Преднагрев",
    quiet: "Тихий", low: "Низкий", medium: "Средний", high: "Высокий", turbo: "Турбо", max: "Макс", min: "Мин",
    one_rotation: "Один поворот",
    vertical: "Вертикально", horizontal: "Горизонтально", stationary: "Стоп",
    espresso: "Эспрессо", americano: "Американо", latte: "Латте", cappuccino: "Капучино",
    normal: "Стандарт", express: "Экспресс", intensive: "Интенсивный",
    bluetooth: "Bluetooth", aux: "AUX", hdmi: "HDMI", usb: "USB",
  })[value] || value;
}
function humanizeScene(id) {
  return ({
    alarm: "Тревога", alice: "Алиса", candle: "Свеча", dinner: "Ужин",
    fantasy: "Фантазия", garland: "Гирлянда", jungle: "Джунгли", movie: "Кино",
    neon: "Неон", night: "Ночь", ocean: "Океан", party: "Вечеринка",
    reading: "Чтение", rest: "Отдых", romance: "Романтика", siren: "Сирена",
    sunrise: "Рассвет", sunset: "Закат",
  })[id] || id;
}
function propLabel(instance) {
  return ({
    amperage: "Сила тока",
    battery_level: "Батарея",
    co2_level: "CO₂",
    humidity: "Влажность",
    illumination: "Освещённость",
    pm1_density: "PM1",
    "pm2.5_density": "PM2.5",
    pm10_density: "PM10",
    power: "Мощность",
    pressure: "Давление",
    temperature: "Температура",
    tvoc: "TVOC",
    voltage: "Напряжение",
    water_level: "Вода",
    electricity_meter: "Электричество",
    gas_meter: "Газ",
    heat_meter: "Тепло",
    water_meter: "Вода",
    open: "Открытие",
    motion: "Движение",
    smoke: "Дым",
    gas: "Газ",
    vibration: "Вибрация",
    water_leak: "Протечка",
    button: "Кнопка",
    food_level: "Корм",
  })[instance] || instance || "Параметр";
}
function formatPropValue(value, unit) {
  if (typeof value === "boolean") return value ? "Да" : "Нет";
  if (typeof value === "object" && value !== null) return JSON.stringify(value);
  const num = typeof value === "number" ? Math.round(value * 100) / 100 : value;
  return `${num}${formatUnit(unit)}`;
}
function formatUnit(unit) {
  if (!unit) return "";
  if (unit.includes("celsius")) return "°";
  if (unit.includes("percent")) return " %";
  if (unit.includes("kelvin")) return " K";
  if (unit.includes("lux")) return " лк";
  if (unit.includes("ppm")) return " ppm";
  if (unit.includes("mcg_m3")) return " мкг/м³";
  if (unit.includes("watt")) return " Вт";
  if (unit.includes("volt")) return " В";
  if (unit.includes("ampere")) return " А";
  if (unit.includes("cubic_meter")) return " м³";
  if (unit.includes("kilowatt_hour")) return " кВт·ч";
  if (unit.includes("pascal")) return " Па";
  if (unit.includes("mmhg")) return " мм рт. ст.";
  return "";
}
