function getStorage(defaults, callback) {
  chrome.storage.local.get(defaults, callback);
}

function setStorage(data, callback) {
  chrome.storage.local.set(data, callback);
}

function addLogEntry(entry, callback) {
  chrome.storage.local.get({ eventLog: [] }, (data) => {
    const entries = data.eventLog || [];
    entries.unshift({ timestamp: Date.now(), ...entry });
    const trimmed = entries.slice(0, 300);
    chrome.storage.local.set({ eventLog: trimmed }, () => {
      if (typeof callback === "function") callback();
    });
  });
}

function addTodoItem(text, callback) {
  const item = { id: Date.now().toString(), text, done: false };
  chrome.storage.local.get({ todos: [] }, (data) => {
    const todos = data.todos || [];
    todos.push(item);
    chrome.storage.local.set({ todos }, () => {
      if (typeof callback === "function") callback(item);
    });
  });
}

function updateTodoList(todos, callback) {
  chrome.storage.local.set({ todos }, callback);
}
