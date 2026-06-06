const logArea = document.getElementById("logArea");
const refreshButton = document.getElementById("refresh");
const clearButton = document.getElementById("clear");
const exportJsonButton = document.getElementById("exportJson");
const exportTextButton = document.getElementById("exportText");
const versionText = document.getElementById("versionText");

function updateVersionText() {
  const manifest = chrome.runtime.getManifest();
  versionText.textContent = `Version ${manifest.version}`;
}

function formatLogEntries(entries) {
  return (entries || []).map((entry) => {
    const ts = new Date(entry.timestamp).toLocaleString();
    return {
      timestamp: ts,
      type: entry.type,
      url: entry.url || "",
      details: entry.details || {}
    };
  });
}

function loadLog() {
  chrome.storage.local.get({ eventLog: [] }, (data) => {
    const formatted = formatLogEntries(data.eventLog || []);
    logArea.textContent = formatted.map((entry) => {
      return `[${entry.timestamp}] ${entry.type} ${JSON.stringify(entry.details)}`;
    }).join("\n") || "No logged events.";
  });
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function exportLog(format) {
  chrome.storage.local.get({ eventLog: [] }, (data) => {
    const entries = formatLogEntries(data.eventLog || []);
    if (!entries.length) {
      alert("No logs available to export.");
      return;
    }

    if (format === "json") {
      const content = JSON.stringify(entries, null, 2);
      const filename = `ad-redirect-blocker-log-${Date.now()}.json`;
      downloadFile(filename, content, "application/json;charset=utf-8");
    } else {
      const content = entries.map((entry) => {
        return `[${entry.timestamp}] ${entry.type} ${entry.url} ${JSON.stringify(entry.details)}`;
      }).join("\n");
      const filename = `ad-redirect-blocker-log-${Date.now()}.txt`;
      downloadFile(filename, content, "text/plain;charset=utf-8");
    }
  });
}

refreshButton.addEventListener("click", loadLog);
clearButton.addEventListener("click", () => {
  chrome.storage.local.set({ eventLog: [] }, loadLog);
});
exportJsonButton.addEventListener("click", () => exportLog("json"));
exportTextButton.addEventListener("click", () => exportLog("text"));

window.addEventListener("DOMContentLoaded", () => {
  updateVersionText();
  loadLog();
});
