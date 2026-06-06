const logArea = document.getElementById("logArea");
const refreshButton = document.getElementById("refresh");
const clearButton = document.getElementById("clear");
const versionText = document.getElementById("versionText");

function updateVersionText() {
  const manifest = chrome.runtime.getManifest();
  versionText.textContent = `Version ${manifest.version}`;
}

function loadLog() {
  chrome.storage.local.get({ eventLog: [] }, (data) => {
    const entries = (data.eventLog || []).map((entry) => {
      const ts = new Date(entry.timestamp).toLocaleString();
      return `[${ts}] ${entry.type} ${JSON.stringify(entry.details || {})}`;
    });
    logArea.textContent = entries.join("\n") || "No logged events.";
  });
}

refreshButton.addEventListener("click", loadLog);
clearButton.addEventListener("click", () => {
  chrome.storage.local.set({ eventLog: [] }, loadLog);
});

window.addEventListener("DOMContentLoaded", () => {
  updateVersionText();
  loadLog();
});
