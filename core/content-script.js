const DEFAULT_CONTENT_SETTINGS = {
  enabled: true,
  blockRedirects: true,
  blockPopups: true,
  logBehavior: true,
  debugMode: false
};

const USER_ACTION_TIMEOUT = 1500;
let userAction = false;
let actionTimer = null;
let contentSettings = { ...DEFAULT_CONTENT_SETTINGS };

const POPUP_PATTERNS = [
  "redirect",
  "adclick",
  "outbrain",
  "taboola",
  "tracking",
  "promo",
  "goto",
  "redir",
  "clk",
  "popup",
  "popunder",
  "sarkarijobnow.net",
  "desihub.cs.in",
  "qxbroker",
  "shikoshaply",
  "gpon"
];

const SUSPICIOUS_FEATURES = [
  "toolbar=0",
  "width=0",
  "height=0",
  "width=1",
  "height=1",
  "left=0",
  "top=0",
  "scrollbars=0",
  "resizable=0",
  "status=0"
];

const SUSPICIOUS_HOSTS = [
  "sarkarijobnow.net",
  "desihub.cs.in",
  "qxbroker",
  "shikoshaply",
  "gpon",
  "doubleclick.net",
  "googlesyndication.com",
  "googleadservices.com",
  "amazon-adsystem.com",
  "adservice",
  "adsystem"
];

const ALLOWLIST_HOSTS = [
  "github.com",
  "google.com",
  "microsoft.com",
  "mozilla.org",
  "stackoverflow.com",
  "npmjs.com"
];

const processedNodeSources = new WeakMap();

function normalizeString(value) {
  return String(value || "").toLowerCase();
}

function isLongEncodedSegment(value) {
  if (!value || typeof value !== "string") {
    return false;
  }
  const segment = value.split(/\W+/).find((part) => part.length >= 50);
  return Boolean(segment && /[A-Za-z0-9_\-]{50,}/.test(segment));
}

function loadContentSettings() {
  chrome.storage.local.get(DEFAULT_CONTENT_SETTINGS, (settings) => {
    contentSettings = Object.assign({}, DEFAULT_CONTENT_SETTINGS, settings);
  });
}

function updateContentSettings(changes) {
  Object.entries(changes).forEach(([key, change]) => {
    if (Object.prototype.hasOwnProperty.call(DEFAULT_CONTENT_SETTINGS, key)) {
      contentSettings[key] = change.newValue;
    }
  });
}

chrome.storage.onChanged.addListener(updateContentSettings);
loadContentSettings();

function markUserAction() {
  userAction = true;
  clearTimeout(actionTimer);
  actionTimer = setTimeout(() => {
    userAction = false;
  }, USER_ACTION_TIMEOUT);
}

function isSuspiciousUrl(url) {
  const normalized = normalizeString(url);
  if (!normalized) {
    return false;
  }

  try {
    const parsed = new URL(normalized, location.href);
    const hostname = parsed.hostname || "";
    const path = normalizeString(parsed.pathname);
    const search = normalizeString(parsed.search);
    const isAllowlisted = ALLOWLIST_HOSTS.some((host) => hostname.endsWith(host));
    const hostSuspicious = SUSPICIOUS_HOSTS.some((host) => hostname.includes(host));
    const pathSuspicious = POPUP_PATTERNS.some((pattern) => path.includes(pattern));
    const searchSuspicious = POPUP_PATTERNS.some((pattern) => search.includes(pattern));
    const trackerMatch = [
      "click_id",
      "clickid",
      "lid",
      "aff_id",
      "affid",
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "ref",
      "referrer",
      "trackid",
      "trk"
    ].some((param) => parsed.searchParams.has(param));
    const randomEncoded = isLongEncodedSegment(parsed.pathname) || isLongEncodedSegment(parsed.search);

    if (hostSuspicious) {
      return true;
    }

    if (trackerMatch && !isAllowlisted) {
      return true;
    }

    if ((pathSuspicious || searchSuspicious) && !isAllowlisted) {
      return true;
    }

    if (randomEncoded && !isAllowlisted) {
      return true;
    }

    return false;
  } catch (error) {
    return POPUP_PATTERNS.some((pattern) => normalized.includes(pattern));
  }
}

function reportEvent(type, details) {
  if (!contentSettings.logBehavior) {
    return;
  }

  chrome.runtime.sendMessage({
    type: "logEvent",
    entry: {
      type,
      details: {
        ...details,
        source: "content_script"
      },
      url: location.href
    }
  });
}

function shouldBlockPopup(url, features) {
  if (!contentSettings.enabled || !contentSettings.blockPopups) {
    return false;
  }

  if (userAction) {
    return false;
  }

  if (url && isSuspiciousUrl(url)) {
    return true;
  }

  if (features && SUSPICIOUS_FEATURES.some((feature) => normalizeString(features).includes(feature))) {
    return true;
  }

  return false;
}

function protectMethod(target, name) {
  const original = target[name];
  target[name] = function (...args) {
    const payload = args[0] && typeof args[0] === "string" ? args[0] : "";
    const features = args[2] && typeof args[2] === "string" ? args[2] : "";

    if (shouldBlockPopup(payload, features)) {
      reportEvent("blocked_popup_attempt", {
        method: name,
        url: payload,
        features
      });
      return null;
    }

    return original.apply(this, args);
  };
}

function protectHistoryMethod(name) {
  const original = history[name];

  history[name] = function (state, title, url) {
    if (!userAction && typeof url === "string" && isSuspiciousUrl(url)) {
      reportEvent("blocked_history_redirect", {
        method: name,
        url
      });
      return;
    }

    return original.apply(this, arguments);
  };
}

function getNodeSource(node) {
  if (!node || node.nodeType !== Node.ELEMENT_NODE) {
    return "";
  }

  return (
    node.getAttribute("src") ||
    node.getAttribute("href") ||
    node.getAttribute("action") ||
    ""
  );
}

function handleSuspiciousNode(node) {
  if (!contentSettings.enabled) {
    return;
  }

  const tagName = node.tagName && node.tagName.toLowerCase();
  const source = getNodeSource(node);
  const target = node.getAttribute && node.getAttribute("target");
  const previousSource = processedNodeSources.get(node);
  if (previousSource === source) {
    return;
  }
  processedNodeSources.set(node, source);

  const suspiciousHref = tagName === "a" && target === "_blank" && isSuspiciousUrl(source);
  const suspiciousForm = tagName === "form" && target === "_blank" && isSuspiciousUrl(source);
  const suspiciousInjection = source && isSuspiciousUrl(source);

  if (!suspiciousHref && !suspiciousForm && !suspiciousInjection) {
    return;
  }

  const details = {
    nodeType: tagName,
    source: source || "",
    target: target || "",
    reason: suspiciousHref
      ? "blank_link_to_suspicious_url"
      : suspiciousForm
      ? "blank_form_to_suspicious_url"
      : "suspicious_element_injection"
  };

  if (contentSettings.blockPopups) {
    if (["iframe", "script", "embed", "object"].includes(tagName)) {
      if (node.parentNode) {
        node.parentNode.removeChild(node);
      }
    }

    if (tagName === "a") {
      node.addEventListener(
        "click",
        (event) => {
          if (!userAction && isSuspiciousUrl(node.href)) {
            reportEvent("blocked_popup_click", details);
            event.preventDefault();
            event.stopImmediatePropagation();
          }
        },
        true
      );
    }

    if (tagName === "form") {
      node.addEventListener(
        "submit",
        (event) => {
          if (!userAction && isSuspiciousUrl(node.action)) {
            reportEvent("blocked_popup_form", details);
            event.preventDefault();
            event.stopImmediatePropagation();
          }
        },
        true
      );
    }
  }

  if (contentSettings.debugMode || contentSettings.blockPopups) {
    reportEvent("suspicious_dom_injection", details);
  }
}

function scanExistingNodes() {
  if (!document.body) {
    return;
  }

  const selector = "iframe,script,embed,object,a[target='_blank'],form[target='_blank']";
  document.querySelectorAll(selector).forEach(handleSuspiciousNode);
}

function initializeDomObserver() {
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.addedNodes) {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            handleSuspiciousNode(node);
            node.querySelectorAll && node.querySelectorAll("iframe,script,embed,object,a[target='_blank'],form[target='_blank']").forEach(handleSuspiciousNode);
          }
        });
      }
      if (mutation.type === "attributes" && mutation.target) {
        handleSuspiciousNode(mutation.target);
      }
    });
  });

  observer.observe(document.documentElement || document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src", "href", "action", "target"]
  });
}

window.addEventListener("mousedown", markUserAction, true);
window.addEventListener("keydown", markUserAction, true);
window.addEventListener("touchstart", markUserAction, true);
window.addEventListener("click", markUserAction, true);

protectMethod(window, "open");

if (window.location && typeof window.location.assign === "function") {
  const originalAssign = window.location.assign;
  window.location.assign = function (url) {
    if (shouldBlockPopup(url, "")) {
      reportEvent("blocked_location_assign", { url });
      return;
    }
    return originalAssign.apply(window.location, arguments);
  };
}

if (window.location && typeof window.location.replace === "function") {
  const originalReplace = window.location.replace;
  window.location.replace = function (url) {
    if (shouldBlockPopup(url, "")) {
      reportEvent("blocked_location_replace", { url });
      return;
    }
    return originalReplace.apply(window.location, arguments);
  };
}

protectHistoryMethod("pushState");
protectHistoryMethod("replaceState");

if (document.readyState !== "loading") {
  scanExistingNodes();
  initializeDomObserver();
} else {
  document.addEventListener("DOMContentLoaded", () => {
    scanExistingNodes();
    initializeDomObserver();
  }, { once: true });
}
