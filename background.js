'use strict';

/* Reminds the user 5 minutes before Tatkal opens for the saved trip, and when it opens. Tidies old data after an update. */

importScripts('shared.js');

const { clean, openings, reminder } = globalThis.Tatkal;

const SEARCH_PAGE = 'https://www.irctc.co.in/nget/train-search';
const EARLY = 5 * 60_000;

async function savedTrip() {
  const { irctcData } = await chrome.storage.local.get('irctcData');
  return clean(irctcData);
}

/** Sets the alarms for the trip that is saved now, and drops those of an earlier one. */
async function planReminders() {
  await chrome.alarms.clearAll();
  const { journey, settings } = await savedTrip();
  if (!settings.reminders) return;
  for (const { group, at } of openings(journey)) {
    for (const [name, when] of [[`${group} soon`, at - EARLY], [`${group} open`, at]]) {
      if (when > Date.now()) chrome.alarms.create(name, { when });
    }
  }
}

function notify(id, { title, message }, { enableSounds }) {
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title,
    message,
    buttons: [{ title: 'Open IRCTC' }],
    priority: 2,
    requireInteraction: true, // stays until it is read
    silent: !enableSounds,
  });
}

/** The trip may have changed since the alarm was set, and a sleeping computer rings late. So it looks again. */
async function ring(alarm) {
  const { journey, settings } = await savedTrip();
  const opening = openings(journey).find(({ group }) => alarm.name.startsWith(group));
  const text = opening && settings.reminders && reminder(opening, journey);
  if (text) notify(opening.group, text, settings);
}

async function openIrctc() {
  const [tab] = await chrome.tabs.query({ url: 'https://www.irctc.co.in/*' });
  if (!tab) {
    await chrome.tabs.create({ url: SEARCH_PAGE }).catch(() => chrome.windows.create({ url: SEARCH_PAGE })); // no window is open
    return;
  }
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}

function openFromNotification(id) {
  chrome.notifications.clear(id);
  openIrctc();
}

/** Version 1 kept whole ID numbers, and records that nothing uses any more. */
async function tidyOldData() {
  const { irctcData, profiles } = await chrome.storage.local.get(['irctcData', 'profiles']);
  if (irctcData) await chrome.storage.local.set({ irctcData: clean(irctcData) });
  if (profiles) {
    await chrome.storage.local.set({ profiles: Object.fromEntries(Object.entries(profiles).map(([name, trip]) => [name, clean(trip)])) });
  }
  await chrome.storage.local.remove(['notificationHistory', 'extensionVersion']);
}

chrome.runtime.onInstalled.addListener(planReminders);
chrome.runtime.onInstalled.addListener(tidyOldData);
chrome.runtime.onStartup.addListener(planReminders);
chrome.storage.onChanged.addListener(({ irctcData }) => { if (irctcData) planReminders(); });
chrome.alarms.onAlarm.addListener(ring);
chrome.notifications.onClicked.addListener(openFromNotification);
chrome.notifications.onButtonClicked.addListener(openFromNotification);

chrome.runtime.onMessage.addListener(async ({ action }) => {
  if (action === 'OPEN_IRCTC') openIrctc();
  if (action === 'TEST_NOTIFICATION') {
    const { settings } = await savedTrip();
    notify('test', { title: 'Reminders work', message: 'You will get one 5 minutes before Tatkal opens, and one when it opens.' }, settings);
  }
});
