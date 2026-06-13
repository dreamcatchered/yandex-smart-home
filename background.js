// Service worker — открывает онбординг при первой установке.

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== "install") return;
  const { yandex_token } = await chrome.storage.local.get("yandex_token");
  if (yandex_token) return; // уже подключено
  chrome.tabs.create({ url: chrome.runtime.getURL("onboarding.html") });
});
