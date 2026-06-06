const taskInput = document.getElementById("taskInput");
const addTaskButton = document.getElementById("addTask");
const taskList = document.getElementById("taskList");

function renderTasks(tasks) {
  taskList.innerHTML = "";
  tasks.forEach((task) => {
    const item = document.createElement("li");
    const text = document.createElement("span");
    text.className = "task-text";
    text.textContent = task.text;
    if (task.done) {
      text.classList.add("done");
    }
    const controls = document.createElement("div");
    const toggleButton = document.createElement("button");
    toggleButton.textContent = task.done ? "Undo" : "Done";
    toggleButton.addEventListener("click", () => {
      chrome.storage.local.get({ todos: [] }, (data) => {
        const todoList = (data.todos || []).map((entry) => {
          if (entry.id === task.id) {
            return { ...entry, done: !entry.done };
          }
          return entry;
        });
        chrome.storage.local.set({ todos: todoList }, () => renderTasks(todoList));
      });
    });
    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", () => {
      chrome.storage.local.get({ todos: [] }, (data) => {
        const todoList = (data.todos || []).filter((entry) => entry.id !== task.id);
        chrome.storage.local.set({ todos: todoList }, () => renderTasks(todoList));
      });
    });
    controls.appendChild(toggleButton);
    controls.appendChild(deleteButton);
    item.appendChild(text);
    item.appendChild(controls);
    taskList.appendChild(item);
  });
}

function loadTasks() {
  chrome.storage.local.get({ todos: [] }, (data) => {
    renderTasks(data.todos || []);
  });
}

addTaskButton.addEventListener("click", () => {
  const text = taskInput.value.trim();
  if (!text) return;
  chrome.storage.local.get({ todos: [] }, (data) => {
    const todos = data.todos || [];
    todos.push({ id: Date.now().toString(), text, done: false });
    chrome.storage.local.set({ todos }, () => {
      taskInput.value = "";
      renderTasks(todos);
    });
  });
});

window.addEventListener("DOMContentLoaded", loadTasks);
