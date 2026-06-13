// options.js — управление подключением и видимостью устройств.

const $ = (sel) => document.querySelector(sel);

let HIDDEN_IDS = new Set();

async function init() {
  $("#heart-icon").innerHTML = icon("heart", { size: 22 });
  $("#don-heart").innerHTML = icon("heart", { size: 14 });
  $("#don-gh").innerHTML = icon("github", { size: 14 });

  $("#connect-btn").addEventListener("click", () => {
    chrome.tabs.create({ url: chrome.runtime.getURL("onboarding.html") });
  });
  $("#reconnect-btn").addEventListener("click", () => {
    chrome.tabs.create({ url: chrome.runtime.getURL("onboarding.html") });
  });
  $("#logout-btn").addEventListener("click", async () => {
    if (!confirm("Удалить токен из расширения? Сами устройства останутся в вашем Яндексе.")) return;
    await clearToken();
    location.reload();
  });

  HIDDEN_IDS = await getHiddenDeviceIds();

  const token = await getToken();
  if (!token) {
    renderNotConnected();
    return;
  }
  try {
    const info = await getUserInfo();
    renderConnected(info);
  } catch (e) {
    if (e instanceof AuthError) renderTokenInvalid();
    else renderError(e.message);
  }
}

function renderNotConnected() {
  $("#status-indicator").className = "status__indicator";
  $("#status-title").textContent = "Не подключено";
  $("#status-sub").textContent = "Чтобы видеть устройства — подключите аккаунт Яндекса.";
  $("#connect-btn").hidden = false;
  $("#reconnect-btn").hidden = true;
  $("#logout-btn").hidden = true;
  $("#devices-card").hidden = true;
}

function renderTokenInvalid() {
  $("#status-indicator").className = "status__indicator is-offline";
  $("#status-title").textContent = "Токен невалидный";
  $("#status-sub").textContent = "Срок действия истёк или вы отозвали доступ. Подключитесь заново.";
  $("#connect-btn").hidden = true;
  $("#reconnect-btn").hidden = false;
  $("#logout-btn").hidden = false;
  $("#devices-card").hidden = true;
}

function renderError(message) {
  $("#status-indicator").className = "status__indicator is-offline";
  $("#status-title").textContent = "Ошибка подключения";
  $("#status-sub").textContent = message;
  $("#reconnect-btn").hidden = false;
  $("#logout-btn").hidden = false;
  $("#devices-card").hidden = true;
}

function renderConnected(info) {
  const devices = info.devices || [];
  const rooms = info.rooms || [];
  const households = info.households || [];
  const hh = households[0]?.name || "ваш умный дом";

  $("#status-indicator").className = "status__indicator is-online";
  $("#status-title").textContent = "Подключено";
  $("#status-sub").textContent = `${hh} · ${devices.length} ${plural(devices.length, "устройство", "устройства", "устройств")}`;

  $("#connect-btn").hidden = true;
  $("#reconnect-btn").hidden = false;
  $("#logout-btn").hidden = false;

  // Список устройств
  $("#devices-card").hidden = false;
  const visibleCount = devices.filter((d) => !HIDDEN_IDS.has(d.id)).length;
  $("#devices-count").textContent = `${visibleCount} из ${devices.length} видны в попапе`;

  renderDevicesByRoom(devices, rooms);
}

function renderDevicesByRoom(devices, rooms) {
  const list = $("#rooms-list");
  list.innerHTML = "";

  const roomDeviceIds = new Set(rooms.flatMap((r) => r.devices || []));
  const groups = [];

  for (const room of rooms) {
    const roomDevices = devices.filter((d) => (room.devices || []).includes(d.id));
    if (roomDevices.length) groups.push({ name: room.name, devices: roomDevices });
  }
  const orphans = devices.filter((d) => !roomDeviceIds.has(d.id));
  if (orphans.length) groups.push({ name: "Без комнаты", devices: orphans });

  for (const g of groups) {
    const block = document.createElement("div");
    block.className = "room-block";
    block.innerHTML = `<h3 class="room-block__title">${escapeHtml(g.name)}</h3><div class="room-block__devices"></div>`;
    const devList = block.querySelector(".room-block__devices");
    for (const d of g.devices) devList.appendChild(renderDeviceRow(d));
    list.appendChild(block);
  }
}

function renderDeviceRow(device) {
  const node = $("#tpl-device-row").content.cloneNode(true);
  const row = node.querySelector(".device-row");
  row.dataset.deviceId = device.id;

  node.querySelector(".device-row__icon").innerHTML = getDeviceIcon(device.type, { size: 22 });
  node.querySelector(".device-row__name").textContent = device.name || "Устройство";
  node.querySelector(".device-row__type").textContent = getDeviceTypeLabel(device.type);

  const input = node.querySelector("input[type=checkbox]");
  const isHidden = HIDDEN_IDS.has(device.id);
  input.checked = !isHidden;
  row.classList.toggle("is-hidden", isHidden);

  input.addEventListener("change", async () => {
    const hide = !input.checked;
    await setDeviceHidden(device.id, hide);
    if (hide) HIDDEN_IDS.add(device.id);
    else HIDDEN_IDS.delete(device.id);
    row.classList.toggle("is-hidden", hide);
    const visibleCount = document.querySelectorAll(".device-row:not(.is-hidden)").length;
    const total = document.querySelectorAll(".device-row").length;
    $("#devices-count").textContent = `${visibleCount} из ${total} видны в попапе`;
  });

  return node;
}

function plural(n, one, few, many) {
  const m = Math.abs(n) % 100;
  const m10 = m % 10;
  if (m > 10 && m < 20) return many;
  if (m10 > 1 && m10 < 5) return few;
  if (m10 === 1) return one;
  return many;
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

init();
