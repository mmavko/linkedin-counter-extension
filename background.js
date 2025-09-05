// --- Constants
const LI_BASE = "https://www.linkedin.com/";
const BADGE_API = `${LI_BASE}voyager/api/voyagerCommunicationsTabBadges?q=tabBadges&countFrom=0`;

const NOTIFICATIONS = "NOTIFICATIONS";
const MESSAGING = "MESSAGING";
const NETWORK = "MY_NETWORK";

const ZERO_COUNTS = { [NOTIFICATIONS]: 0, [MESSAGING]: 0, [NETWORK]: 0 };

// --- On install/start: set alarm and do an initial fetch ASAP
chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("checkBadges", { periodInMinutes: 1 });
  getBadgeCount(); // initial pull
  // Optional: set default badge colors once
  chrome.action.setBadgeBackgroundColor({ color: [248, 161, 23, 255] }); // orange
  chrome.action.setBadgeTextColor({ color: [255, 255, 255, 255] }); // white
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create("checkBadges", { periodInMinutes: 1 });
  getBadgeCount();
});

// --- Alarm timer
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "checkBadges") getBadgeCount();
});

// --- Toolbar click: focus LI tab or open Notifications
chrome.action.onClicked.addListener(() => goToLinkedIn());

function goToLinkedIn() {
  chrome.tabs.query({ url: "*://www.linkedin.com/*" }, (tabs) => {
    if (tabs && tabs.length > 0) {
      chrome.tabs.update(tabs[0].id, { active: true });
    } else {
      chrome.tabs.create({ url: `${LI_BASE}notifications/` });
    }
  });
}

// --- Core: fetch counts and update badge/tooltip
async function getBadgeCount() {
  try {
    const { csrfToken } = await chrome.storage.local.get(["csrfToken"]);
    if (!csrfToken) {
      updateBadge(-1, ZERO_COUNTS);
      return;
    }

    const res = await fetch(BADGE_API, {
      method: "GET",
      credentials: "include",
      headers: {
        "csrf-token": csrfToken,
        "X-RestLi-Protocol-Version": "2.0.0",
        Accept: "application/json",
      },
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const counts = { ...ZERO_COUNTS };
    let total = 0;

    if (Array.isArray(data?.elements)) {
      for (const el of data.elements) {
        if (
          el?.tab &&
          typeof el.count === "number" &&
          counts.hasOwnProperty(el.tab)
        ) {
          counts[el.tab] = el.count;
          total += el.count;
        }
      }
    }

    await chrome.storage.local.set(counts);
    updateBadge(total, counts);
  } catch (err) {
    console.error("Badge fetch error:", err);
    updateBadge(-1, ZERO_COUNTS);
  }
}

function updateBadge(total, counts) {
  const n = counts[NETWORK] ?? 0;
  const m = counts[MESSAGING] ?? 0;
  const notif = counts[NOTIFICATIONS] ?? 0;

  const hoverText = `My Network: ${n}   Messages: ${m}   Notifications: ${notif}`;
  chrome.action.setTitle({ title: hoverText });

  if (total === -1) {
    chrome.action.setBadgeText({ text: "?" });
    // background/text colors were set on install
  } else if (total > 0) {
    chrome.action.setBadgeText({ text: String(total) });
  } else {
    chrome.action.setBadgeText({ text: "" });
  }
}

// --- Messages from content script
chrome.runtime.onMessage.addListener((req, _sender, _sendResponse) => {
  if (req?.action === "updateToken" && typeof req.token === "string") {
    chrome.storage.local.set({ csrfToken: req.token }, () => {
      // Pull fresh counts when token updates
      getBadgeCount();
    });
  }

  if (req?.action === "resetBadge") {
    const key = req.badgeType;
    if ([NOTIFICATIONS, MESSAGING, NETWORK].includes(key)) {
      chrome.storage.local.get(
        [NOTIFICATIONS, MESSAGING, NETWORK],
        (current) => {
          const newCounts = {
            [NOTIFICATIONS]: current[NOTIFICATIONS] ?? 0,
            [MESSAGING]: current[MESSAGING] ?? 0,
            [NETWORK]: current[NETWORK] ?? 0,
          };
          newCounts[key] = 0;
          chrome.storage.local.set(newCounts, () => {
            // Recompute total & update badge
            const total =
              (newCounts[NOTIFICATIONS] +
                newCounts[MESSAGING] +
                newCounts[NETWORK]) |
              0;
            updateBadge(total, newCounts);
          });
        },
      );
    }
  }
});
