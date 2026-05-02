// ============================================================
// IRCTC Tatkal Booking Assistant - Background Service Worker
// Fixed Version - Resolved Anonymous Function Error
// ============================================================

'use strict';

// ============================================================
// SECTION 1: CONSTANTS & CONFIGURATION
// ============================================================

const IRCTC_URL = 'https://www.irctc.co.in/nget/train-search';

const TATKAL_TIMES = {
  AC: {
    label: 'AC Classes (1A, 2A, 3A, CC)',
    warnHour: 9,
    warnMinute: 55,
    openHour: 10,
    openMinute: 0,
    warnId: 'tatkal_ac_warn',
    openId: 'tatkal_ac_open'
  },
  NON_AC: {
    label: 'Non-AC Classes (SL, 2S)',
    warnHour: 10,
    warnMinute: 55,
    openHour: 11,
    openMinute: 0,
    warnId: 'tatkal_nonac_warn',
    openId: 'tatkal_nonac_open'
  }
};

const ALARM_NAME = 'tatkalCheck';
const ALARM_INTERVAL_MINUTES = 1;

// ============================================================
// SECTION 2: UTILITY / HELPER FUNCTIONS
// (All defined at TOP before any usage — fixes hoisting issues)
// ============================================================

/**
 * Safely checks if a Chrome API is available.
 * @param {any} apiRef
 * @returns {boolean}
 */
function isAPIAvailable(apiRef) {
  try {
    return apiRef !== undefined && apiRef !== null;
  } catch (e) {
    return false;
  }
}

/**
 * Safe logger with consistent prefix.
 * @param {string} level - 'log' | 'warn' | 'error'
 * @param {string} message
 * @param {any} [data]
 */
function logger(level, message, data) {
  try {
    const prefix = '[Tatkal Assistant]';
    if (data !== undefined) {
      console[level](`${prefix} ${message}`, data);
    } else {
      console[level](`${prefix} ${message}`);
    }
  } catch (e) {
    // Silently fail if console is unavailable
  }
}

/**
 * FIXED: Gets current time safely without using object shorthand.
 * Avoids anonymous function errors in service worker context.
 * @returns {{ hours: number, minutes: number, seconds: number, timeString: string }}
 */
function getCurrentTime() {
  // Explicitly create Date object step by step
  // to avoid any service worker scope issue
  var now = new Date();

  var hours   = now.getHours();
  var minutes = now.getMinutes();
  var seconds = now.getSeconds();

  // Build time string manually — avoid toLocaleTimeString()
  // which can behave differently in service worker contexts
  var hStr = hours.toString().padStart(2, '0');
  var mStr = minutes.toString().padStart(2, '0');
  var sStr = seconds.toString().padStart(2, '0');
  var timeString = hStr + ':' + mStr + ':' + sStr;

  // Return as explicit object — not using shorthand
  return {
    hours:      hours,
    minutes:    minutes,
    seconds:    seconds,
    timeString: timeString
  };
}

/**
 * Pads a number to 2 digits.
 * @param {number} n
 * @returns {string}
 */
function padTwo(n) {
  return n.toString().padStart(2, '0');
}

/**
 * Safely gets data from chrome.storage.local.
 * @param {string[]} keys
 * @returns {Promise<object>}
 */
function getStorageData(keys) {
  return new Promise(function (resolve, reject) {
    if (!isAPIAvailable(chrome.storage)) {
      reject(new Error('Storage API not available'));
      return;
    }
    chrome.storage.local.get(keys, function (result) {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve(result);
      }
    });
  });
}

/**
 * Safely sets data in chrome.storage.local.
 * @param {object} data
 * @returns {Promise<void>}
 */
function setStorageData(data) {
  return new Promise(function (resolve, reject) {
    if (!isAPIAvailable(chrome.storage)) {
      reject(new Error('Storage API not available'));
      return;
    }
    chrome.storage.local.set(data, function () {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve();
      }
    });
  });
}

/**
 * Opens or focuses an existing IRCTC tab.
 * @returns {Promise<chrome.tabs.Tab>}
 */
function focusOrOpenIRCTC() {
  return new Promise(function (resolve, reject) {
    if (!isAPIAvailable(chrome.tabs)) {
      reject(new Error('Tabs API not available'));
      return;
    }

    chrome.tabs.query({ url: 'https://www.irctc.co.in/*' }, function (existingTabs) {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
        return;
      }

      if (existingTabs && existingTabs.length > 0) {
        var tab = existingTabs[0];
        chrome.tabs.update(tab.id, { active: true }, function () {
          chrome.windows.update(tab.windowId, { focused: true }, function () {
            logger('log', 'Focused existing IRCTC tab ID: ' + tab.id);
            resolve(tab);
          });
        });
      } else {
        chrome.tabs.create({ url: IRCTC_URL }, function (newTab) {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            logger('log', 'Opened new IRCTC tab ID: ' + newTab.id);
            resolve(newTab);
          }
        });
      }
    });
  });
}

// ============================================================
// SECTION 3: NOTIFICATION SYSTEM
// ============================================================

/**
 * Tracks sent notifications to prevent duplicate alerts same day.
 * @param {string} id
 * @param {string} title
 * @param {string} type
 */
function trackNotificationSent(id, title, type) {
  var today = new Date().toDateString();

  getStorageData(['notificationHistory'])
    .then(function (result) {
      var history = result.notificationHistory || { date: '', sent: {} };

      // Reset if new day
      if (history.date !== today) {
        history.date = today;
        history.sent = {};
      }

      history.sent[id] = {
        title:  title,
        type:   type,
        sentAt: new Date().toISOString()
      };

      return setStorageData({ notificationHistory: history });
    })
    .then(function () {
      logger('log', 'Notification tracked: ' + id);
    })
    .catch(function (e) {
      logger('error', 'Failed to track notification: ' + e.message);
    });
}

/**
 * Checks if a notification was already sent today.
 * @param {string} notificationId
 * @returns {Promise<boolean>}
 */
function wasNotificationSentToday(notificationId) {
  return getStorageData(['notificationHistory'])
    .then(function (result) {
      var today   = new Date().toDateString();
      var history = result.notificationHistory || {};

      if (history.date !== today) return false;
      return !!(history.sent && history.sent[notificationId]);
    })
    .catch(function () {
      return false;
    });
}

/**
 * Clears a specific notification by ID.
 * @param {string} notificationId
 */
function clearNotification(notificationId) {
  if (!isAPIAvailable(chrome.notifications)) return;

  chrome.notifications.clear(notificationId, function (wasCleared) {
    if (chrome.runtime.lastError) {
      logger('error', 'Failed to clear notification: ' + chrome.runtime.lastError.message);
    } else {
      logger('log', 'Notification cleared: ' + notificationId + ' → ' + wasCleared);
    }
  });
}

/**
 * Shows a Chrome desktop notification safely.
 * @param {string} id
 * @param {string} title
 * @param {string} message
 * @param {string} type
 */
function showNotification(id, title, message, type) {
  if (!isAPIAvailable(chrome.notifications)) {
    logger('warn', 'Notifications API not available');
    return;
  }

  if (type === undefined) {
    type = 'info';
  }

  var iconUrl = chrome.runtime.getURL('icons/icon128.png');

  var options = {
    type:                'basic',
    iconUrl:             iconUrl,
    title:               title,
    message:             message,
    priority:            2,
    requireInteraction:  true,
    silent:              false
  };

  chrome.notifications.create(id, options, function (notificationId) {
    if (chrome.runtime.lastError) {
      logger(
        'error',
        'Notification failed [' + id + ']: ' + chrome.runtime.lastError.message
      );
    } else {
      logger('log', 'Notification shown → ' + notificationId);
      trackNotificationSent(notificationId, title, type);
    }
  });
}

// ============================================================
// SECTION 4: TATKAL TIME CHECKING LOGIC
// ============================================================

/**
 * Checks if current time matches target and fires notification once per day.
 * @param {number} currentHour
 * @param {number} currentMinute
 * @param {number} targetHour
 * @param {number} targetMinute
 * @param {string} notifId
 * @param {string} title
 * @param {string} message
 * @param {string} type
 * @returns {Promise<void>}
 */
function checkAndNotify(
  currentHour,
  currentMinute,
  targetHour,
  targetMinute,
  notifId,
  title,
  message,
  type
) {
  if (currentHour !== targetHour || currentMinute !== targetMinute) {
    return Promise.resolve();
  }

  return wasNotificationSentToday(notifId)
    .then(function (alreadySent) {
      if (!alreadySent) {
        logger('log', 'Triggering notification: ' + notifId);
        showNotification(notifId, title, message, type);
      } else {
        logger('log', 'Already sent today — skipping: ' + notifId);
      }
    });
}

/**
 * FIXED: Main time-check function — called every minute by alarm.
 * Uses explicit variable assignment to prevent anonymous function errors.
 * @returns {Promise<void>}
 */
function checkTatkalTime() {
  // FIXED: Store getCurrentTime() result in a variable first
  // then destructure — avoids the "anonymous function" error
  var timeObj  = getCurrentTime();
  var hours    = timeObj.hours;
  var minutes  = timeObj.minutes;
  var timeStr  = timeObj.timeString;

  logger('log', 'Time check at ' + timeStr);

  // Check user preferences first
  return getStorageData(['irctcData'])
    .then(function (result) {
      var data   = result.irctcData;
      var notify = true;

      if (data && data.settings && data.settings.enableSounds === false) {
        notify = false;
        logger('log', 'Notifications disabled by user');
      }

      if (!notify) return Promise.resolve();

      // Chain all time checks sequentially
      return checkAndNotify(
        hours, minutes,
        TATKAL_TIMES.AC.warnHour,
        TATKAL_TIMES.AC.warnMinute,
        TATKAL_TIMES.AC.warnId,
        '🚂 AC Tatkal Opens in 5 Minutes!',
        'AC Tatkal (1A, 2A, 3A, CC) opens at 10:00 AM.\nOpen IRCTC and be ready!',
        'warning'
      )
      .then(function () {
        return checkAndNotify(
          hours, minutes,
          TATKAL_TIMES.AC.openHour,
          TATKAL_TIMES.AC.openMinute,
          TATKAL_TIMES.AC.openId,
          '🔴 AC TATKAL IS OPEN NOW!',
          'AC Tatkal is LIVE at 10:00 AM!\nClick to open IRCTC and book now!',
          'open'
        );
      })
      .then(function () {
        return checkAndNotify(
          hours, minutes,
          TATKAL_TIMES.NON_AC.warnHour,
          TATKAL_TIMES.NON_AC.warnMinute,
          TATKAL_TIMES.NON_AC.warnId,
          '🚂 Non-AC Tatkal Opens in 5 Minutes!',
          'Non-AC Tatkal (SL, 2S) opens at 11:00 AM.\nOpen IRCTC and be ready!',
          'warning'
        );
      })
      .then(function () {
        return checkAndNotify(
          hours, minutes,
          TATKAL_TIMES.NON_AC.openHour,
          TATKAL_TIMES.NON_AC.openMinute,
          TATKAL_TIMES.NON_AC.openId,
          '🔴 NON-AC TATKAL IS OPEN NOW!',
          'Non-AC Tatkal is LIVE at 11:00 AM!\nClick to open IRCTC and book now!',
          'open'
        );
      });
    })
    .catch(function (e) {
      logger('error', 'Error in checkTatkalTime: ' + e.message);
    });
}

// ============================================================
// SECTION 5: ALARM MANAGEMENT
// ============================================================

/**
 * Clears all existing alarms and creates a fresh one.
 */
function setupTatkalAlarms() {
  if (!isAPIAvailable(chrome.alarms)) {
    logger('warn', 'Alarms API not available');
    return;
  }

  chrome.alarms.clearAll(function (wasCleared) {
    if (chrome.runtime.lastError) {
      logger('error', 'Failed to clear alarms: ' + chrome.runtime.lastError.message);
      return;
    }

    logger('log', 'Alarms cleared: ' + wasCleared);

    chrome.alarms.create(ALARM_NAME, {
      delayInMinutes:  0.1,
      periodInMinutes: ALARM_INTERVAL_MINUTES
    });

    logger('log', 'Alarm created: ' + ALARM_NAME);
  });
}

/**
 * Logs all currently active alarms.
 */
function logActiveAlarms() {
  if (!isAPIAvailable(chrome.alarms)) return;

  chrome.alarms.getAll(function (alarms) {
    if (alarms.length === 0) {
      logger('log', 'No active alarms');
    } else {
      logger('log', 'Active alarms: ' + alarms.length, alarms);
    }
  });
}

// ============================================================
// SECTION 6: NEXT TATKAL TIME CALCULATOR
// ============================================================

/**
 * FIXED: Calculates next Tatkal times without shorthand object syntax.
 * @returns {{ ac: object, nonAc: object }}
 */
function getNextTatkalTimes() {
  var now = new Date();

  function getNextOccurrence(hour, minute) {
    var target = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hour,
      minute,
      0,
      0
    );

    // If already passed today, move to tomorrow
    if (now >= target) {
      target.setDate(target.getDate() + 1);
    }

    var diffMs  = target.getTime() - now.getTime();
    var diffSec = Math.floor(diffMs / 1000);
    var diffMin = Math.floor(diffSec / 60);
    var diffHr  = Math.floor(diffMin / 60);

    var tHour = padTwo(target.getHours());
    var tMin  = padTwo(target.getMinutes());
    var tSec  = padTwo(target.getSeconds());

    var tDay   = padTwo(target.getDate());
    var tMonth = padTwo(target.getMonth() + 1);
    var tYear  = target.getFullYear();

    return {
      targetTime:  tHour + ':' + tMin + ':' + tSec,
      targetDate:  tDay + '/' + tMonth + '/' + tYear,
      diffMs:      diffMs,
      diffHours:   diffHr,
      diffMinutes: diffMin % 60,
      diffSeconds: diffSec % 60,
      isToday:     target.toDateString() === now.toDateString(),
      isSoon:      diffMs < 5 * 60 * 1000
    };
  }

  return {
    ac: {
      label: TATKAL_TIMES.AC.label,
      warn:  getNextOccurrence(TATKAL_TIMES.AC.warnHour, TATKAL_TIMES.AC.warnMinute),
      open:  getNextOccurrence(TATKAL_TIMES.AC.openHour, TATKAL_TIMES.AC.openMinute)
    },
    nonAc: {
      label: TATKAL_TIMES.NON_AC.label,
      warn:  getNextOccurrence(TATKAL_TIMES.NON_AC.warnHour, TATKAL_TIMES.NON_AC.warnMinute),
      open:  getNextOccurrence(TATKAL_TIMES.NON_AC.openHour, TATKAL_TIMES.NON_AC.openMinute)
    }
  };
}

// ============================================================
// SECTION 7: EVENT LISTENERS
// ============================================================

// ---- Install / Update ----
chrome.runtime.onInstalled.addListener(function (details) {
  logger('log', 'Extension event: ' + details.reason);

  if (details.reason === 'install') {
    logger('log', 'First install — setting up defaults');

    setStorageData({
      irctcData:           null,
      notificationHistory: { date: '', sent: {} },
      extensionVersion:    chrome.runtime.getManifest().version
    })
    .then(function () {
      logger('log', 'Default storage values set');
    })
    .catch(function (e) {
      logger('error', 'Failed to set defaults: ' + e.message);
    });

  } else if (details.reason === 'update') {
    logger(
      'log',
      'Updated from v' + details.previousVersion +
      ' to v' + chrome.runtime.getManifest().version
    );
  }

  setupTatkalAlarms();
  logActiveAlarms();
});

// ---- Browser Startup ----
chrome.runtime.onStartup.addListener(function () {
  logger('log', 'Browser started — re-initializing');
  setupTatkalAlarms();
});

// ---- Alarm Fired ----
if (isAPIAvailable(chrome.alarms)) {
  chrome.alarms.onAlarm.addListener(function (alarm) {
    logger('log', 'Alarm fired: ' + alarm.name);

    if (alarm.name === ALARM_NAME) {
      checkTatkalTime().catch(function (e) {
        logger('error', 'Alarm handler error: ' + e.message);
      });
    }
  });
} else {
  logger('warn', 'Alarms API not available');
}

// ---- Notification Clicked ----
if (
  isAPIAvailable(chrome.notifications) &&
  isAPIAvailable(chrome.notifications.onClicked)
) {
  chrome.notifications.onClicked.addListener(function (notificationId) {
    logger('log', 'Notification clicked: ' + notificationId);

    clearNotification(notificationId);

    focusOrOpenIRCTC().catch(function (e) {
      logger('error', 'Failed to open IRCTC: ' + e.message);
    });
  });
} else {
  logger('warn', 'Notifications onClicked API not available');
}

// ---- Notification Closed ----
if (
  isAPIAvailable(chrome.notifications) &&
  isAPIAvailable(chrome.notifications.onClosed)
) {
  chrome.notifications.onClosed.addListener(function (notificationId, byUser) {
    logger('log', 'Notification closed: ' + notificationId + ' by user: ' + byUser);
  });
}

// ---- Messages from popup.js / content.js ----
chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  logger('log', 'Message: ' + message.action);

  if (message.action === 'OPEN_IRCTC') {
    focusOrOpenIRCTC()
      .then(function (tab) {
        sendResponse({ success: true, tabId: tab.id });
      })
      .catch(function (e) {
        sendResponse({ success: false, error: e.message });
      });
    return true; // Keep channel open
  }

  if (message.action === 'TEST_NOTIFICATION') {
    showNotification(
      'tatkal_test',
      '✅ Tatkal Assistant Test',
      'Notifications are working! You will be alerted before Tatkal opens.',
      'info'
    );
    sendResponse({ success: true });
    return false;
  }

  if (message.action === 'RESET_NOTIFICATION_HISTORY') {
    setStorageData({ notificationHistory: { date: '', sent: {} } })
      .then(function () {
        logger('log', 'Notification history reset');
        sendResponse({ success: true });
      })
      .catch(function (e) {
        sendResponse({ success: false, error: e.message });
      });
    return true;
  }

  if (message.action === 'SETUP_ALARMS') {
    setupTatkalAlarms();
    sendResponse({ success: true });
    return false;
  }

  if (message.action === 'GET_TATKAL_TIMES') {
    var times = getNextTatkalTimes();
    sendResponse({ success: true, times: times });
    return false;
  }

  if (message.action === 'GET_STATUS') {
    var timeObj = getCurrentTime();
    var status  = {
      version:                chrome.runtime.getManifest().version,
      alarmsAvailable:        isAPIAvailable(chrome.alarms),
      notificationsAvailable: isAPIAvailable(chrome.notifications),
      tabsAvailable:          isAPIAvailable(chrome.tabs),
      currentTime:            timeObj.timeString
    };
    sendResponse({ success: true, status: status });
    return false;
  }

  logger('warn', 'Unknown action: ' + message.action);
  sendResponse({ success: false, error: 'Unknown action: ' + message.action });
  return false;
});

// ---- Keep-Alive Port ----
chrome.runtime.onConnect.addListener(function (port) {
  if (port.name === 'keepAlive') {
    logger('log', 'Keep-alive connected');
    port.onDisconnect.addListener(function () {
      logger('log', 'Keep-alive disconnected');
    });
  }
});

// ============================================================
// SECTION 8: GLOBAL ERROR HANDLER
// ============================================================

self.addEventListener('unhandledrejection', function (event) {
  logger('error', 'Unhandled rejection: ' + (event.reason && event.reason.message
    ? event.reason.message
    : String(event.reason)
  ));
  event.preventDefault();
});

// ============================================================
// STARTUP LOG
// ============================================================

(function () {
  var timeObj = getCurrentTime();
  logger('log', 'Service worker started v' + chrome.runtime.getManifest().version);
  logger('log', 'Current time: ' + timeObj.timeString);
}());