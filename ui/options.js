const enabledCheckbox = document.getElementById("enabled");
const blockRedirectsCheckbox = document.getElementById("blockRedirects");
const blockPopupsCheckbox = document.getElementById("blockPopups");
const debugModeCheckbox = document.getElementById("debugMode");
const logBehaviorCheckbox = document.getElementById("logBehavior");
const apiKeyInput = document.getElementById("apiKey");
const allowChatCheckbox = document.getElementById("allowChat");
const recentLog = document.getElementById("recentLog");
const saveButton = document.getElementById("saveButton");
const versionText = document.getElementById("versionText");

function updateVersionText() {
  const manifest = chrome.runtime.getManifest();
  versionText.textContent = `Version ${manifest.version}`;
}

function loadSettings() {
  chrome.runtime.sendMessage({ type: "getSettings" }, (settings) => {
    enabledCheckbox.checked = settings.enabled;
    blockRedirectsCheckbox.checked = settings.blockRedirects;
    blockPopupsCheckbox.checked = settings.blockPopups;
    debugModeCheckbox.checked = settings.debugMode;
    logBehaviorCheckbox.checked = settings.logBehavior;
    apiKeyInput.value = settings.apiKey || "";
    allowChatCheckbox.checked = settings.allowChat;
  });
}

function loadRecentLog() {
  chrome.storage.local.get({ eventLog: [] }, (data) => {
    const lines = (data.eventLog || []).slice(0, 15).map((entry) => {
      const date = new Date(entry.timestamp).toLocaleString();
      return `[${date}] ${entry.type}: ${JSON.stringify(entry.details || entry)}`;
    });
    recentLog.value = lines.join("\n") || "No recent events.";
  });
}

saveButton.addEventListener("click", () => {
  const settings = {
    enabled: enabledCheckbox.checked,
    blockRedirects: blockRedirectsCheckbox.checked,
    blockPopups: blockPopupsCheckbox.checked,
    debugMode: debugModeCheckbox.checked,
    logBehavior: logBehaviorCheckbox.checked,
    apiKey: apiKeyInput.value.trim(),
    allowChat: allowChatCheckbox.checked
  };
  chrome.runtime.sendMessage({ type: "saveSettings", settings }, (response) => {
    if (response && response.success) {
      saveButton.textContent = "Saved";
      setTimeout(() => {
        saveButton.textContent = "Save settings";
      }, 1200);
    }
  });
});

window.addEventListener("DOMContentLoaded", () => {
  updateVersionText();
  loadSettings();
  loadRecentLog();
});
