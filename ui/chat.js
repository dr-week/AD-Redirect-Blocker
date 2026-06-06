const chatWindow = document.getElementById("chatWindow");
const userInput = document.getElementById("userInput");
const sendButton = document.getElementById("sendButton");
const status = document.getElementById("status");

function appendMessage(role, text) {
  const wrapper = document.createElement("div");
  wrapper.className = `message ${role}`;
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  wrapper.appendChild(bubble);
  chatWindow.appendChild(wrapper);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function setStatus(text) {
  status.textContent = text;
}

function askLocalAssistant(question) {
  const answer = `I can help with extension settings and redirect blocking. Your message was: ${question}`;
  appendMessage("assistant", answer);
  setStatus("Local assistance provided.");
}

function sendChatMessage(prompt) {
  chrome.runtime.sendMessage({ type: "getSettings" }, (settings) => {
    if (!settings.allowChat) {
      appendMessage("assistant", "Chat is disabled in options. Enable it and provide an API key.");
      setStatus("Chat disabled.");
      return;
    }
    if (!settings.apiKey) {
      appendMessage("assistant", "No API key configured. Please add one in options.");
      setStatus("API key missing.");
      return;
    }
    setStatus("Sending request...");
    fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.apiKey}`
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: [
          { role: "system", content: "You are an assistant focused on browser extension redirect blocking and behavior analysis." },
          { role: "user", content: prompt }
        ],
        max_tokens: 250
      })
    })
      .then((response) => response.json())
      .then((result) => {
        const text = result.choices?.[0]?.message?.content || "No response from API.";
        appendMessage("assistant", text);
        setStatus("Response received.");
      })
      .catch((error) => {
        appendMessage("assistant", "Failed to contact the API. Check your key and network.");
        setStatus(`Error: ${error.message}`);
      });
  });
}

sendButton.addEventListener("click", () => {
  const text = userInput.value.trim();
  if (!text) return;
  appendMessage("user", text);
  userInput.value = "";
  if (text.toLowerCase().includes("help") || text.toLowerCase().includes("status")) {
    askLocalAssistant(text);
  } else {
    sendChatMessage(text);
  }
});

window.addEventListener("DOMContentLoaded", () => {
  setStatus("Ready to chat about redirect protection.");
});
