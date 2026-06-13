// onboarding.js — мастер первой настройки.

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const TOTAL_STEPS = 5;
let currentStep = 1;

async function init() {
  // Иконки
  $("#ft-1").innerHTML = icon("home", { size: 20 });
  $("#ft-2").innerHTML = icon("play", { size: 20 });
  $("#ft-3").innerHTML = icon("lock", { size: 20 });
  $("#warn-icon").innerHTML = icon("alertCircle", { size: 18 });
  $("#ic-ext").innerHTML = icon("external", { size: 16 });
  $("#check-icon").innerHTML = icon("check", { size: 56 });
  $("#ft-2-1").innerHTML = icon("home", { size: 20 });
  $("#ft-2-2").innerHTML = icon("plus", { size: 20 });
  $("#heart-icon").innerHTML = icon("heart", { size: 22 });
  $("#don-heart").innerHTML = icon("heart", { size: 14 });
  $("#don-gh").innerHTML = icon("github", { size: 14 });

  // Redirect URI
  const redirectUri = getRedirectUri();
  $("#redirect-uri").textContent = redirectUri;
  $("#copy-redirect").addEventListener("click", async () => {
    await navigator.clipboard.writeText(redirectUri);
    const btn = $("#copy-redirect");
    const original = btn.textContent;
    btn.textContent = "Скопировано ✓";
    setTimeout(() => (btn.textContent = original), 1200);
  });

  // Восстановим Client ID если уже был
  const { yandex_client_id } = await chrome.storage.local.get("yandex_client_id");
  if (yandex_client_id) $("#client-id").value = yandex_client_id;

  // Кнопки навигации
  $$("[data-next]").forEach((b) => b.addEventListener("click", () => goStep(currentStep + 1)));
  $$("[data-prev]").forEach((b) => b.addEventListener("click", () => goStep(currentStep - 1)));

  $("#connect-btn").addEventListener("click", onConnect);
  $("#save-token-btn").addEventListener("click", onSaveManualToken);
  $("#open-settings-btn").addEventListener("click", () => {
    chrome.tabs.update({ url: chrome.runtime.getURL("options.html") });
  });

  updateProgress();
}

function goStep(n) {
  if (n < 1 || n > TOTAL_STEPS) return;
  currentStep = n;
  $$(".step").forEach((s) => s.classList.remove("is-active"));
  $(`.step[data-step="${n}"]`).classList.add("is-active");
  updateProgress();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateProgress() {
  const pct = (currentStep / TOTAL_STEPS) * 100;
  $("#progress-bar").style.width = pct + "%";
}

async function onConnect() {
  const btn = $("#connect-btn");
  const status = $("#status");
  const clientId = $("#client-id").value.trim();
  if (!clientId) {
    status.textContent = "Введите Client ID";
    status.className = "status-line danger-text";
    return;
  }
  await chrome.storage.local.set({ yandex_client_id: clientId });

  btn.disabled = true;
  status.innerHTML = '<span class="spinner"></span> Открываю окно Яндекс...';
  status.className = "status-line muted";

  try {
    await startOAuth(clientId);
    const info = await getUserInfo();
    const deviceCount = (info.devices || []).length;
    const householdCount = (info.households || []).length;
    $("#success-lead").innerHTML = `
      Расширение подключено к&nbsp;вашему умному дому.<br>
      Найдено: <b>${deviceCount}</b> ${plural(deviceCount, "устройство", "устройства", "устройств")} в&nbsp;<b>${householdCount}</b> ${plural(householdCount, "доме", "домах", "домах")}.
    `;
    goStep(5);
  } catch (e) {
    status.textContent = "Ошибка: " + e.message;
    status.className = "status-line danger-text";
  } finally {
    btn.disabled = false;
  }
}

async function onSaveManualToken() {
  const status = $("#status");
  const token = $("#manual-token").value.trim();
  if (!token) {
    status.textContent = "Вставьте токен";
    status.className = "status-line danger-text";
    return;
  }
  await setToken(token);
  try {
    const info = await getUserInfo();
    const deviceCount = (info.devices || []).length;
    $("#success-lead").innerHTML = `
      Токен принят. Найдено <b>${deviceCount}</b> ${plural(deviceCount, "устройство", "устройства", "устройств")}.
    `;
    goStep(5);
  } catch (e) {
    status.textContent = "Ошибка: " + e.message;
    status.className = "status-line danger-text";
  }
}

function plural(n, one, few, many) {
  const m = Math.abs(n) % 100;
  const m10 = m % 10;
  if (m > 10 && m < 20) return many;
  if (m10 > 1 && m10 < 5) return few;
  if (m10 === 1) return one;
  return many;
}

init();
