function readCsrfToken() {
  const cookie = document.cookie.split('; ').find(row => row.startsWith('JSESSIONID='));
  if (cookie) {
    const token = cookie.split('=')[1].replace(/"+/g, '');
    chrome.runtime.sendMessage({ action: "updateToken", token: token });
  }
}

function resetBadge(type) {
  chrome.runtime.sendMessage({ action: "resetBadge", badgeType: type });
}

function setupListeners() {
  const messageHeader = document.querySelector('header.msg-overlay-bubble-header');
  if (messageHeader) {
    messageHeader.addEventListener('click', () => resetBadge('MESSAGING'));
  }

  const notificationsLink = document.querySelector('[href*="/notifications/"]');
  if (notificationsLink) {
    notificationsLink.addEventListener('click', () => resetBadge('NOTIFICATIONS'));
  }

  const messagingLink = document.querySelector('[href*="/messaging/"]');
  if (messagingLink) {
    messagingLink.addEventListener('click', () => resetBadge('MESSAGING'));
  }

  const networkLink = document.querySelector('[href*="/mynetwork/"]');
  if (networkLink) {
    networkLink.addEventListener('click', () => resetBadge('MY_NETWORK'));
  }
}

readCsrfToken();
setTimeout(setupListeners, 1000);

// Check for login completion
if (window.location.href.includes("/login/")) {
  function checkFinishLogin() {
    if (!window.location.href.includes("/login/")) {
      readCsrfToken();
    } else {
      setTimeout(checkFinishLogin, 3000);
    }
  }
  setTimeout(checkFinishLogin, 3000);
}