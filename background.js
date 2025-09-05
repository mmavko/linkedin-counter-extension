let badgeCount = 0;
const badgeURL = "https://www.linkedin.com/voyager/api/voyagerCommunicationsTabBadges?q=tabBadges&countFrom=0";
const liURL = "https://www.linkedin.com/";
const notifications = "NOTIFICATIONS";
const messaging = "MESSAGING";
const network = "MY_NETWORK";

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("checkBadges", { periodInMinutes: 1 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "checkBadges") {
    getBadgeCount();
  }
});

chrome.action.onClicked.addListener((tab) => {
  goToLinkedIn();
});

function getBadgeCount() {
  chrome.storage.local.get(['csrfToken'], (result) => {
    if (!result.csrfToken) {
      updateBadgeCount(-1);
      return;
    }

    fetch(badgeURL, {
      headers: {
        'csrf-token': result.csrfToken,
        'X-RestLi-Protocol-Version': '2.0.0'
      }
    })
    .then(response => response.json())
    .then(data => {
      let count = 0;
      let newCounts = { [notifications]: 0, [messaging]: 0, [network]: 0 };
      data.elements.forEach(element => {
        newCounts[element.tab] = element.count;
        count += element.count;
      });
      chrome.storage.local.set(newCounts, () => {
        updateBadgeCount(count);
      });
    })
    .catch(error => {
      console.error('Error:', error);
      updateBadgeCount(-1);
    });
  });
}

function updateBadgeCount(count) {
  badgeCount = count;
  chrome.storage.local.get([notifications, messaging, network], (result) => {
    // Set hover text
    const hoverText = `My Network: ${result[network]} Messages: ${result[messaging]} Notifications: ${result[notifications]}`;
    chrome.action.setTitle({title: hoverText});
    
    if (count === -1) {
      chrome.action.setBadgeText({ text: "?" });
      chrome.action.setBadgeBackgroundColor({ color: [150, 150, 150, 230] }); // Gray color for error state
      chrome.action.setBadgeTextColor({ color: [255, 255, 255, 255] }); // White text color
    } else if (count > 0) {
      chrome.action.setBadgeText({ text: count.toString() });
      chrome.action.setBadgeBackgroundColor({ color: [248, 161, 23, 255] }); // Green background color
      chrome.action.setBadgeTextColor({ color: [255, 255, 255, 255] }); // White text color
    } else {
      chrome.action.setBadgeText({ text: "" });
    }
  });
}

function goToLinkedIn() {
  chrome.tabs.query({ url: "*://www.linkedin.com/*" }, (tabs) => {
    if (tabs.length > 0) {
      // If a LinkedIn tab is already open, activate it
      chrome.tabs.update(tabs[0].id, { active: true });
    } else {
      // If no LinkedIn tab is open, create a new one
      chrome.tabs.create({ url: `${liURL}notifications/` });
    }
  });
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "updateToken") {
    chrome.storage.local.set({ csrfToken: request.token }, () => {
      getBadgeCount();
    });
  }
});