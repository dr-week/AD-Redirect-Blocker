const DEFAULT_SETTINGS = {
  enabled: true,
  blockRedirects: true,
  blockPopups: true,
  logBehavior: true,
  apiKey: "",
  allowChat: false,
  debugMode: false
};

const REDIRECT_PATTERNS = [
  "adclick",
  "promotion",
  "outbrain",
  "taboola",
  "tracking",
  "redirect",
  "go.php",
  "go.html",
  "redir",
  "jump",
  "clk",
  "affiliate",
  "clickid",
  "click_id",
  "lid",
  "popup",
  "popunder",
  "landingpage"
];

const TRACKER_PARAMETERS = [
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
];

const BLOCK_HOSTS = [
  "doubleclick.net",
  "pagead2.googlesyndication.com",
  "adclick.g.doubleclick.net",
  "googleadservices.com",
  "amazon-adsystem.com",
  "qxbroker.com",
  "shikoshaply.shop",
  "gpon",
  "adservice",
  "adsystem",
  "ads.",
  "sarkarijobnow.net",
  "desihub.cs.in"
];

const ALLOWLIST_HOSTS = [
  "github.com",
  "google.com",
  "microsoft.com",
  "mozilla.org",
  "stackoverflow.com",
  "npmjs.com"
];

function isLongEncodedSegment(value) {
  if (!value || typeof value !== "string") {
    return false;
  }
  const segment = value.split(/\W+/).find((part) => part.length >= 50);
  return Boolean(segment && /[A-Za-z0-9_\-]{50,}/.test(segment));
}

let currentSettings = { ...DEFAULT_SETTINGS };

function refreshSettings() {
  chrome.storage.local.get(DEFAULT_SETTINGS, (settings) => {
    currentSettings = settings;
  });
}

function logEvent(entry) {
  if (!entry || typeof entry !== "object") return;
  if (!currentSettings.logBehavior) return;

  const storedDetails = entry.details && typeof entry.details === "object" ? entry.details : {};
  const details = {
    ...storedDetails,
    source: storedDetails.source || "service_worker"
  };

  chrome.storage.local.get({ eventLog: [] }, (result) => {
    const events = result.eventLog || [];
    events.unshift({
      timestamp: Date.now(),
      ...entry,
      details
    });
    const trimmed = events.slice(0, 300);
    chrome.storage.local.set({ eventLog: trimmed });
  });
}

function hasTrackerParameter(parsedUrl) {
  return TRACKER_PARAMETERS.some((param) => parsedUrl.searchParams.has(param));
}

function isSuspiciousUrl(url) {
  if (!url || typeof url !== "string") {
    return false;
  }

  const normalized = url.toLowerCase();
  const simplePattern = REDIRECT_PATTERNS.some((pattern) => normalized.includes(pattern));

  try {
    const parsed = new URL(normalized);
    const hostname = parsed.hostname || "";
    const path = parsed.pathname ? parsed.pathname.toLowerCase() : "";
    const search = parsed.search ? parsed.search.toLowerCase() : "";
    const isAllowlisted = ALLOWLIST_HOSTS.some((host) => hostname.endsWith(host));
    const hostMatch = BLOCK_HOSTS.some((host) => hostname.includes(host));
    const pathSuspicious = REDIRECT_PATTERNS.some((pattern) => path.includes(pattern));
    const searchSuspicious = REDIRECT_PATTERNS.some((pattern) => search.includes(pattern));
    const trackerMatch = hasTrackerParameter(parsed);
    const randomEncoded = isLongEncodedSegment(parsed.pathname) || isLongEncodedSegment(parsed.search);

    if (hostMatch) {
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
    return simplePattern;
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(null, (stored) => {
    const init = Object.assign({}, DEFAULT_SETTINGS, stored);
    chrome.storage.local.set(init, refreshSettings);
  });
});

chrome.storage.onChanged.addListener(() => {
  refreshSettings();
});

refreshSettings();

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (!currentSettings.enabled || !currentSettings.blockRedirects) return {};
    const { url, type } = details;
    if (!url || !type) return {};
    if (!isSuspiciousUrl(url)) return {};

    const isNavigation = type === "main_frame" || type === "sub_frame";
    const eventType = isNavigation ? "blocked_redirect" : "suspicious_request";
    const reason = isNavigation ? "suspicious_navigation" : "suspicious_subresource";

    logEvent({
      type: eventType,
      url,
      requestType: type,
      reason,
      details: {
        initiator: details.initiator || "unknown"
      }
    });

    if (isNavigation) {
      return { cancel: true };
    }
    return {};
  },
  { urls: ["<all_urls>"] },
  ["blocking"]
);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;
  if (message.type === "getSettings") {
    chrome.storage.local.get(DEFAULT_SETTINGS, (settings) => {
      sendResponse(settings);
    });
    return true;
  }
  if (message.type === "saveSettings") {
    chrome.storage.local.set(message.settings, () => {
      sendResponse({ success: true });
    });
    return true;
  }
  if (message.type === "logEvent") {
    logEvent(message.entry);
    sendResponse({ success: true });
    return true;
  }
});
