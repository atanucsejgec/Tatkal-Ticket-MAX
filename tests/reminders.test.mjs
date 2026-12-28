import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { inDays, saved, start } from './irctc.mjs';

const { openings } = globalThis.Tatkal;
const MINUTE = 60_000;

let irctc;
before(async () => { irctc = await start(); });
after(() => irctc.close());

/** When a saved trip should be announced: 5 minutes before each opening, and at the opening. */
const announced = ({ journey }) => openings(journey).flatMap(({ at }) => [at - 5 * MINUTE, at]).sort();

/**
 * Saves a trip, and passes once exactly these reminders are planned and stay so.
 * They must stay, because while Chrome starts they are planned twice in a row, with a moment without any in between.
 */
async function assertPlans(data, times) {
  await irctc.save(data);
  await irctc.worker.until(async (expected) => {
    const right = async () => (await chrome.alarms.getAll()).map((alarm) => alarm.scheduledTime).sort().join() === expected;
    return await right() && await new Promise((resolve) => setTimeout(resolve, 100, true)) && right();
  }, times.join()).catch(async (error) => {
    assert.deepEqual(await irctc.worker.run(async () => (await chrome.alarms.getAll()).map((alarm) => alarm.scheduledTime).sort()), times);
    throw error;
  });
}

test('reminds 5 minutes before the opening and at the opening of the saved trip', async () => {
  const data = saved({ journey: { date: inDays(4), class: '3A' } });
  const [{ at }] = openings(data.journey);
  await assertPlans(data, [at - 5 * MINUTE, at]);
});

test('moves the reminders when the trip changes', async () => {
  const first = saved({ journey: { date: inDays(4), class: '3A' } });
  const second = saved({ journey: { date: inDays(6), class: 'SL' } });
  await assertPlans(first, announced(first));
  await assertPlans(second, announced(second));
});

test('reminds of both openings while no class is chosen', async () => {
  const data = saved({ journey: { date: inDays(4), class: '' } });
  assert.equal(announced(data).length, 4);
  await assertPlans(data, announced(data));
});

test('plans nothing for other quotas, for past openings, or when reminders are off', async () => {
  const good = saved({ journey: { date: inDays(4) } });
  const trips = [
    { journey: { date: inDays(4), quota: 'GN' } },
    { journey: { date: inDays(0) } },
    { journey: { date: inDays(4) }, settings: { reminders: false } },
  ];
  for (const trip of trips) {
    await assertPlans(good, announced(good));
    await assertPlans(saved(trip), []);
  }
});

/** Lets an alarm go off while the extension believes it is `now`, and returns the notification it shows. */
async function ring(data, now) {
  await assertPlans(data, data.settings.reminders ? announced(data) : []);
  return irctc.worker.run(async (time) => {
    const { now: realNow } = Date;
    const { create } = chrome.notifications;
    const shown = new Promise((resolve) => {
      chrome.notifications.create = (id, options) => { resolve(options); return Promise.resolve(id); };
      setTimeout(resolve, 1500, null);
    });
    Date.now = () => time;
    chrome.alarms.create('AC soon', { when: realNow() + 50 });
    const options = await shown;
    Date.now = realNow;
    chrome.notifications.create = create;
    return options && { title: options.title, message: options.message, silent: options.silent };
  }, now);
}

test('shows the reminder when the alarm goes off, with a sound only if wanted', async () => {
  const data = saved({ journey: { date: inDays(4), class: '3A' } });
  const [{ at }] = openings(data.journey);
  const quiet = await ring(data, at - 5 * MINUTE);
  assert.equal(quiet.title, 'Tatkal opens in 5 minutes');
  assert.match(quiet.message, /AC classes open at 10:00/);
  assert.equal(quiet.silent, true);
  const loud = await ring(saved({ journey: data.journey, settings: { enableSounds: true } }), at - 5 * MINUTE);
  assert.equal(loud.silent, false);
});

test('stays quiet when reminders were switched off in the meantime', async () => {
  const data = saved({ journey: { date: inDays(4), class: '3A' }, settings: { reminders: false } });
  assert.equal(await ring(data, openings(data.journey)[0].at), null);
});

test('opens IRCTC once, and then goes back to that tab', async () => {
  const popup = await irctc.chrome.open(`chrome-extension://${irctc.chrome.extensionId}/popup.html`);
  const irctcTabs = () => irctc.worker.run(async () => (await chrome.tabs.query({ url: 'https://www.irctc.co.in/*' })).map((tab) => tab.active));
  const openIrctc = () => popup.run(() => { chrome.runtime.sendMessage({ action: 'OPEN_IRCTC' }); });
  await openIrctc();
  await irctc.worker.until(async () => (await chrome.tabs.query({ url: 'https://www.irctc.co.in/*' })).length === 1);
  await openIrctc();
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.deepEqual(await irctcTabs(), [true]);
});

// Last, because it restarts the extension.
test('keeps only what is needed of the data that version 1 saved', async () => {
  const old = { journey: { from: 'NDLS' }, passengers: [{ name: 'Asha Verma', age: '34', idType: 'Aadhaar', idNumber: '1111 2222 3456' }] };
  await irctc.worker.run((data) => chrome.storage.local.set({ irctcData: data, profiles: { Home: data }, notificationHistory: [], extensionVersion: '1.0.0' }), old);
  await irctc.worker.run(() => { setTimeout(() => chrome.runtime.reload(), 50); });
  await new Promise((resolve) => setTimeout(resolve, 500));

  const popup = await irctc.chrome.open(`chrome-extension://${irctc.chrome.extensionId}/popup.html`);
  await popup.until(async () => !(await chrome.storage.local.get('extensionVersion')).extensionVersion);
  const { irctcData, profiles, ...rest } = await popup.run(() => chrome.storage.local.get());
  for (const trip of [irctcData, profiles.Home]) {
    assert.equal(trip.journey.from, 'NDLS');
    assert.deepEqual(trip.passengers.map((person) => [person.name, person.idNumber]), [['Asha Verma', '3456']]);
  }
  assert.deepEqual(rest, {});
});
