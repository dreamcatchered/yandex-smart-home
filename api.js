// Обёртка над Yandex IoT API.
// Документация: https://yandex.ru/dev/dialogs/smart-home/doc/concepts/platform-protocol.html

const API_BASE = "https://api.iot.yandex.net/v1.0";

async function getToken() {
  const { yandex_token } = await chrome.storage.local.get("yandex_token");
  return yandex_token || null;
}

async function setToken(token) {
  await chrome.storage.local.set({ yandex_token: token });
}

async function clearToken() {
  await chrome.storage.local.remove("yandex_token");
}

async function getHiddenDeviceIds() {
  const { hidden_device_ids } = await chrome.storage.local.get("hidden_device_ids");
  return new Set(hidden_device_ids || []);
}

async function setDeviceHidden(deviceId, hidden) {
  const set = await getHiddenDeviceIds();
  if (hidden) set.add(deviceId);
  else set.delete(deviceId);
  await chrome.storage.local.set({ hidden_device_ids: [...set] });
}

class AuthError extends Error {
  constructor(message) {
    super(message);
    this.name = "AuthError";
  }
}

async function apiFetch(path, options = {}) {
  const token = await getToken();
  if (!token) throw new AuthError("Нет токена. Авторизуйтесь в настройках.");

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (res.status === 401 || res.status === 403) {
    throw new AuthError("Токен невалидный или истёк. Переавторизуйтесь.");
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}

// GET /user/info — вся структура: дома, комнаты, устройства, сценарии, состояния.
async function getUserInfo() {
  return apiFetch("/user/info");
}

// GET /devices/{id} — детальная информация по одному устройству.
async function getDevice(deviceId) {
  return apiFetch(`/devices/${deviceId}`);
}

// POST /devices/actions — отправка команд устройствам.
// actions: [{ id, actions: [{ type, state: { instance, value } }] }]
async function sendDeviceActions(actions) {
  return apiFetch("/devices/actions", {
    method: "POST",
    body: JSON.stringify({ devices: actions }),
  });
}

// Удобная обёртка: одна команда одному устройству.
async function setCapability(deviceId, type, instance, value) {
  return sendDeviceActions([
    {
      id: deviceId,
      actions: [{ type, state: { instance, value } }],
    },
  ]);
}

// Запуск сценария.
async function runScenario(scenarioId) {
  return apiFetch(`/scenarios/${scenarioId}/actions`, { method: "POST" });
}

// === OAuth (implicit flow через chrome.identity.launchWebAuthFlow) ===

function getRedirectUri() {
  // https://<extension-id>.chromiumapp.org/ — этот URL надо указать в Redirect URI
  // приложения на oauth.yandex.ru.
  return chrome.identity.getRedirectURL();
}

async function startOAuth(clientId) {
  if (!clientId) throw new Error("Не указан Client ID");

  const redirectUri = getRedirectUri();
  const authUrl =
    `https://oauth.yandex.ru/authorize?response_type=token` +
    `&client_id=${encodeURIComponent(clientId)}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&scope=${encodeURIComponent("iot:view iot:control")}` +
    `&force_confirm=yes`;

  const redirectResponse = await new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow(
      { url: authUrl, interactive: true },
      (responseUrl) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (!responseUrl) {
          reject(new Error("Авторизация отменена"));
          return;
        }
        resolve(responseUrl);
      }
    );
  });

  // Yandex отдаёт токен в hash-фрагменте: #access_token=...&token_type=bearer&expires_in=...
  const hash = redirectResponse.split("#")[1] || "";
  const params = new URLSearchParams(hash);
  const token = params.get("access_token");
  if (!token) {
    const err = params.get("error_description") || params.get("error") || "не вернулся access_token";
    throw new Error(`OAuth ошибка: ${err}`);
  }
  await setToken(token);
  return token;
}
