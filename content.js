// Read LinkedIn JSESSIONID (if not HttpOnly) and pass it to background as csrfToken
function readCsrfToken() {
  try {
    const cookie = document.cookie
      .split("; ")
      .find((row) => row.startsWith("JSESSIONID="));

    if (!cookie) return;

    const token = cookie.split("=")[1]?.replace(/"+/g, "");
    if (token) {
      chrome.runtime.sendMessage({ action: "updateToken", token });
    }
  } catch (_e) {
    // ignore
  }
}

// Ask background to zero a specific section's count
function resetBadge(type) {
  chrome.runtime.sendMessage({ action: "resetBadge", badgeType: type });
}

// Attach lightweight listeners for when user opens sections
function setupListeners() {
  const messageHeader = document.querySelector(
    "header.msg-overlay-bubble-header",
  );
  if (messageHeader) {
    messageHeader.addEventListener("click", () => resetBadge("MESSAGING"));
  }

  const notificationsLink = document.querySelector('[href*="/notifications/"]');
  if (notificationsLink) {
    notificationsLink.addEventListener("click", () =>
      resetBadge("NOTIFICATIONS"),
    );
  }

  const messagingLink = document.querySelector('[href*="/messaging/"]');
  if (messagingLink) {
    messagingLink.addEventListener("click", () => resetBadge("MESSAGING"));
  }

  const networkLink = document.querySelector('[href*="/mynetwork/"]');
  if (networkLink) {
    networkLink.addEventListener("click", () => resetBadge("MY_NETWORK"));
  }
}

// Initial token read + delayed listener wiring to allow DOM to settle
readCsrfToken();
setTimeout(setupListeners, 1000);

// If we're on the login flow, poll until login completes, then read token again
if (location.href.includes("/login/")) {
  (function waitForLogin() {
    if (!location.href.includes("/login/")) {
      readCsrfToken();
    } else {
      setTimeout(waitForLogin, 3000);
    }
  })();
}
