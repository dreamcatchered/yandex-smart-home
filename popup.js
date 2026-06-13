// popup.js — рендер главного экрана.

const app = document.getElementById("app");
let STATE = { households: [], rooms: [], devices: [], scenarios: [], activeHouseholdId: null };

document.addEventListener("DOMContentLoaded", boot);

async function boot() {
  const token = await getToken();
  if (!token) return renderNoAuth();
  renderLoading();
  await loadAndRender();
}

function renderNoAuth() {
  app.innerHTML = `
    <div class="placeholder">
      <div class="placeholder__icon">${icon("home", { size: 48 })}</div>
      <div class="placeholder__title">Не подключено</div>
      <div class="placeholder__text">Чтобы видеть и управлять устройствами, подключите аккаунт Яндекса.</div>
      <button class="btn btn-primary" id="open-options">Подключить аккаунт</button>
    </div>`;
  document.getElementById("open-options").addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });
}

function renderLoading() {
  app.innerHTML = `
    <div class="placeholder">
      <span class="spinner"></span>
      <div class="placeholder__text">Загружаю устройства…</div>
    </div>`;
}

function renderError(message) {
  app.innerHTML = `
    <div class="placeholder">
      <div class="placeholder__icon danger-text">${icon("alertCircle", { size: 48 })}</div>
      <div class="placeholder__title">Что-то пошло не так</div>
      <div class="placeholder__text">${escapeHtml(message)}</div>
      <button class="btn btn-primary" id="retry">Повторить</button>
      <button class="btn btn-secondary" id="open-options-2">Открыть настройки</button>
    </div>`;
  document.getElementById("retry").addEventListener("click", boot);
  document.getElementById("open-options-2").addEventListener("click", () => chrome.runtime.openOptionsPage());
}

async function loadAndRender() {
  try {
    const [info, hiddenIds] = await Promise.all([getUserInfo(), getHiddenDeviceIds()]);
    STATE.households = info.households || [];
    STATE.rooms = info.rooms || [];
    STATE.devices = (info.devices || []).filter((d) => !hiddenIds.has(d.id));
    STATE.scenarios = info.scenarios || [];
    if (!STATE.activeHouseholdId && STATE.households.length) {
      STATE.activeHouseholdId = STATE.households[0].id;
    }
    render();
  } catch (e) {
    if (e instanceof AuthError) renderNoAuth();
    else renderError(e.message);
  }
}

function getActiveHousehold() {
  return STATE.households.find((h) => h.id === STATE.activeHouseholdId) || STATE.households[0];
}

function render() {
  const household = getActiveHousehold();
  const householdName = household ? household.name : "Мой дом";

  const rooms = STATE.rooms.filter((r) => !household || r.household_id === household.id);
  const roomDeviceIds = new Set(rooms.flatMap((r) => r.devices || []));

  const devicesInRooms = rooms.map((room) => ({
    room,
    devices: STATE.devices.filter((d) => (room.devices || []).includes(d.id)),
  }));

  const orphanDevices = STATE.devices.filter(
    (d) => !roomDeviceIds.has(d.id) && (!household || !d.household_id || d.household_id === household.id)
  );

  const scenarios = STATE.scenarios.filter(
    (s) => !household || !s.household_id || s.household_id === household.id
  );

  app.innerHTML = "";

  // Шапка
  const head = document.createElement("div");
  head.className = "head";
  head.innerHTML = `
    <div class="head__title" ${STATE.households.length > 1 ? 'role="button"' : ""}>
      <span>${escapeHtml(householdName)}</span>
      ${STATE.households.length > 1 ? `<span class="chev">${icon("chevronDown", { size: 18, strokeWidth: 2.4 })}</span>` : ""}
    </div>
    <div class="head__actions">
      <button class="icon-btn" id="refresh" title="Обновить" aria-label="Обновить">${icon("refresh", { size: 18 })}</button>
      <button class="icon-btn" id="settings" title="Настройки" aria-label="Настройки">${icon("settings", { size: 18 })}</button>
    </div>`;
  app.appendChild(head);
  head.querySelector("#refresh").addEventListener("click", boot);
  head.querySelector("#settings").addEventListener("click", () => chrome.runtime.openOptionsPage());

  if (STATE.households.length > 1) {
    head.querySelector(".head__title").addEventListener("click", showHouseholdSwitcher);
  }

  // Сценарии
  if (scenarios.length) {
    const sc = document.createElement("div");
    sc.className = "scenarios";
    for (const s of scenarios) {
      const btn = document.createElement("button");
      btn.className = "scenario-chip";
      btn.innerHTML = `
        <span class="dot">${icon("play", { size: 11, strokeWidth: 2.5 })}</span>
        <span class="scenario-chip__name">${escapeHtml(s.name)}</span>`;
      btn.addEventListener("click", () => runScenarioWithFeedback(s, btn));
      sc.appendChild(btn);
    }
    app.appendChild(sc);
  }

  // Комнаты
  for (const { room, devices } of devicesInRooms) {
    if (!devices.length) continue;
    app.appendChild(renderRoom(room.name, devices));
  }

  if (orphanDevices.length) app.appendChild(renderRoom("Без комнаты", orphanDevices));

  if (!devicesInRooms.flatMap((r) => r.devices).length && !orphanDevices.length && !scenarios.length) {
    const empty = document.createElement("div");
    empty.className = "placeholder";
    empty.innerHTML = `
      <div class="placeholder__title">Пусто</div>
      <div class="placeholder__text">В этом доме пока нет устройств.</div>`;
    app.appendChild(empty);
  }
}

function showHouseholdSwitcher() {
  const names = STATE.households.map((h, i) => `${i + 1}. ${h.name}`).join("\n");
  const ans = prompt(`Выберите дом (номер):\n${names}`);
  const idx = parseInt(ans, 10) - 1;
  if (idx >= 0 && idx < STATE.households.length) {
    STATE.activeHouseholdId = STATE.households[idx].id;
    render();
  }
}

function renderRoom(name, devices) {
  const wrap = document.createElement("div");
  wrap.className = "room";
  wrap.innerHTML = `
    <div class="room__head">
      <span class="room__title">${escapeHtml(name)}</span>
      <span class="room__chev">${icon("chevronRight", { size: 16, strokeWidth: 2.4 })}</span>
    </div>
    <div class="devices-grid"></div>`;
  const grid = wrap.querySelector(".devices-grid");
  for (const d of devices) grid.appendChild(renderDevice(d));
  return wrap;
}

function getOnOffCap(device) {
  return device.capabilities?.find((c) => c.type === "devices.capabilities.on_off");
}

function isDeviceOnline(device) {
  return !device.state || device.state === "online";
}

function renderDevice(device) {
  const card = document.createElement("div");
  card.className = "device-card";
  card.dataset.deviceId = device.id;

  const onOff = getOnOffCap(device);
  const isOn = onOff?.state?.value === true;
  const online = isDeviceOnline(device);

  if (isOn) card.classList.add("is-on");
  if (!online) card.classList.add("is-offline");

  const offlineBadge = !online
    ? `<span class="device-card__offline" title="Не в сети">${icon("wifiOff", { size: 12, strokeWidth: 2.4 })}</span>`
    : "";

  card.innerHTML = `
    <div class="device-card__main" role="button" tabindex="0">
      <div class="device-card__icon">
        <span class="device-icon">${getDeviceIcon(device.type, { size: 32, strokeWidth: 1.7 })}</span>
        ${offlineBadge}
      </div>
      <div class="device-card__title">${escapeHtml(device.name || "Устройство")}</div>
    </div>`;

  // Кнопка питания — только если устройство умеет on_off
  if (onOff) {
    const actions = document.createElement("div");
    actions.className = "device-card__actions";
    const powerBtn = document.createElement("button");
    powerBtn.type = "button";
    powerBtn.className = "dev-btn dev-btn-power" + (isOn ? " is-on" : "");
    powerBtn.title = isOn ? "Выключить" : "Включить";
    powerBtn.setAttribute("aria-label", powerBtn.title);
    powerBtn.innerHTML = icon("power", { size: 18, strokeWidth: 2.2 });
    powerBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      await togglePower(device, powerBtn);
    });
    if (!online) {
      powerBtn.disabled = true;
      powerBtn.title = "Устройство не в сети";
    }
    actions.appendChild(powerBtn);
    card.appendChild(actions);
  }

  // Клик / Enter по основной области — модалка
  const main = card.querySelector(".device-card__main");
  main.addEventListener("click", () => openDeviceModal(device.id));
  main.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openDeviceModal(device.id);
    }
  });

  return card;
}

async function togglePower(device, btn) {
  const onOff = getOnOffCap(device);
  if (!onOff) return;
  const newValue = !(onOff.state?.value === true);
  btn.classList.add("is-loading");
  try {
    const res = await setCapability(device.id, "devices.capabilities.on_off", "on", newValue);
    const status = res?.devices?.[0]?.capabilities?.[0]?.state?.action_result?.status;
    if (status && status !== "DONE") {
      throw new Error(res.devices[0].capabilities[0].state.action_result.error_message || "Команда не выполнена");
    }
    if (onOff.state) onOff.state.value = newValue;
    else onOff.state = { instance: "on", value: newValue };

    const card = btn.closest(".device-card");
    card.classList.toggle("is-on", newValue);
    btn.classList.toggle("is-on", newValue);
    btn.title = newValue ? "Выключить" : "Включить";
  } catch (e) {
    toast(e.message, true);
  } finally {
    btn.classList.remove("is-loading");
  }
}

async function runScenarioWithFeedback(scenario, btn) {
  const dot = btn.querySelector(".dot");
  const originalHtml = dot.innerHTML;
  dot.innerHTML = '<span class="spinner" style="width:10px;height:10px;border-width:1.5px"></span>';
  try {
    await runScenario(scenario.id);
    dot.innerHTML = icon("check", { size: 12, strokeWidth: 2.5 });
    toast(`Запущен: ${scenario.name}`);
    setTimeout(() => (dot.innerHTML = originalHtml), 1400);
  } catch (e) {
    dot.innerHTML = originalHtml;
    toast(e.message, true);
  }
}

function toast(text, isError = false) {
  const t = document.createElement("div");
  t.className = "toast" + (isError ? " is-error" : "");
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
