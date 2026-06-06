const statusText = document.getElementById("statusText");
const versionText = document.getElementById("versionText");
const openOptions = document.getElementById("openOptions");
const openLog = document.getElementById("openLog");
const openTodo = document.getElementById("openTodo");
const openChat = document.getElementById("openChat");

function updateStatus() {
  const manifest = chrome.runtime.getManifest();
  versionText.textContent = `Version ${manifest.version}`;
  chrome.runtime.sendMessage({ type: "getSettings" }, (settings) => {
    if (!settings) {
      statusText.textContent = "Unable to read settings.";
      return;
    }
    statusText.textContent = settings.enabled
      ? "Redirect protection is enabled."
      : "Redirect protection is disabled.";
  });
}

function openPage(path) {
  chrome.tabs.create({ url: chrome.runtime.getURL(path) });
}

openOptions.addEventListener("click", () => openPage("ui/options.html"));
openLog.addEventListener("click", () => openPage("ui/log.html"));
openTodo.addEventListener("click", () => openPage("ui/todo.html"));
openChat.addEventListener("click", () => openPage("ui/chat.html"));

window.addEventListener("DOMContentLoaded", updateStatus);
