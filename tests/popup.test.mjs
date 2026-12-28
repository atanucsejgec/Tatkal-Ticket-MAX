// The popup, used the way a person uses it: typing, and pressing what is written on the screen.
import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { inDays, saved, start } from './irctc.mjs';

const { showDate } = globalThis.Tatkal;

// Every group has a Chrome of its own and runs one test at a time, because these tests change what is saved.
const group = (name, tests) => describe(name, { concurrency: 1 }, () => {
  const browser = {};
  before(async () => { Object.assign(browser, await start()); });
  after(() => browser.close());
  beforeEach(() => browser.worker.run(() => chrome.storage.local.clear()));
  tests(browser);
});

const stored = (irctc) => irctc.worker.run(() => chrome.storage.local.get());

/** Opens the popup in a window of its own, with this trip saved. */
async function open(irctc, irctcData, profiles) {
  if (irctcData) await irctc.save(irctcData);
  if (profiles) await irctc.worker.run((p) => chrome.storage.local.set({ profiles: p }), profiles);
  const popup = await irctc.chrome.open(`chrome-extension://${irctc.chrome.extensionId}/popup.html`, { width: 680, height: 540 });
  await popup.until(() => document.querySelector('#go')?.textContent);
  return popup;
}

/** Presses the button or choice whose text starts like this. */
const press = (popup, text) => popup.run((start) => {
  const found = [...document.querySelectorAll('button, label')]
    .find((e) => e.checkVisibility() && e.textContent.replace(/\s+/g, ' ').trim().startsWith(start));
  if (!found) throw new Error(`Nothing to press that starts with “${start}”`);
  found.click();
}, text);

/** Types into a field with real key input, over what it holds, and stays in the field. */
async function type(popup, name, text) {
  await popup.run((n) => {
    const field = document.querySelector(`[name="${n}"]`);
    field.focus();
    if (document.activeElement !== field) throw new Error(`${n} is not on the screen`);
    field.select();
  }, name);
  await popup.cdp('Input.insertText', { text });
}
const leave = (popup) => popup.run(() => document.activeElement.blur());
const value = (popup, name) => popup.run((n) => document.querySelector(`[name="${n}"]`).value, name);
const text = (popup, selector) => popup.run((s) => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() ?? null, selector);
const visible = (popup, selector) => popup.run((s) => [...document.querySelectorAll(s)].some((e) => e.checkVisibility()), selector);
/** The message beside a field, or '' while there is none. */
const problem = (popup, name) => popup.run((n) => {
  const message = document.querySelector(`[data-problem="${n}"]`);
  return message.checkVisibility() ? message.textContent : '';
}, name);
const status = (popup, view) => text(popup, `nav [data-view=${view}] span`);
/** What a berth of the drawing holds: the names on it. */
const lyingOn = (popup, berth) => popup.run((code) => {
  const place = document.querySelector(`[name="passenger.berth"][value="${code}"]`).closest('label');
  return [...place.querySelectorAll('.figure')].filter((e) => e.checkVisibility()).map((e) => e.title);
}, berth);

const people = (...names) => names.map((name) => ({ name, age: '34', gender: 'F' }));

describe('popup', { concurrency: 3 }, () => {
  group('trip', (irctc) => {
    test('shows what version 1 had saved', async () => {
      const popup = await open(irctc, {
        journey: { from: 'NEW DELHI - NDLS', to: 'MUMBAI CENTRAL - MMCT', date: inDays(1), class: '3A', quota: 'PT', trainNumber: '12952' },
        passengers: [{ name: 'Asha Verma', age: '34', gender: 'F', berth: 'LB', idType: 'PAN', idNumber: 'ABCDE1234F', nationality: 'IN', food: true }],
        contact: { mobile: '9876543210', autoUpgrade: true, optOutInsurance: false },
        payment: { method: 'upi', upiId: 'asha@bank' },
        settings: { username: 'asha1990', autoFillLogin: false, highlightButtons: true, autoDismissAlerts: true, enableSounds: true },
      });
      const shown = await popup.run(() => {
        const values = {};
        for (const field of document.querySelectorAll('[name*="."]')) {
          if (field.type === 'checkbox') values[field.name] = field.checked;
          else if (field.type !== 'radio' || field.checked) values[field.name] = field.value;
        }
        return values;
      });
      assert.deepEqual(shown, {
        'journey.from': 'NEW DELHI - NDLS', 'journey.to': 'MUMBAI CENTRAL - MMCT', 'journey.date': inDays(1), 'journey.class': '3A', 'journey.quota': 'PT', 'journey.trainNumber': '12952',
        'passenger.name': 'Asha Verma', 'passenger.age': '34', 'passenger.gender': 'F', 'passenger.berth': 'LB', 'passenger.food': 'V', 'passenger.nationality': 'IN', 'passenger.idType': 'PAN', 'passenger.idNumber': '234F',
        'contact.mobile': '9876543210', 'contact.autoUpgrade': true, 'contact.optOutInsurance': false,
        'payment.method': 'upi', 'payment.upiId': 'asha@bank',
        'settings.username': 'asha1990', 'settings.autoFillLogin': false, 'settings.highlightButtons': true, 'settings.reminders': true, 'settings.enableSounds': true,
      });
      await popup.close();
    });

    test('saves every change right away, without a button', async () => {
      const popup = await open(irctc);
      await type(popup, 'journey.from', 'New Delhi - NDLS');
      await type(popup, 'journey.to', 'Patna - PNBE');
      await press(popup, showDate(inDays(2)).split(' ').slice(0, 2).join(' ')); // the day in the strip, like "Wed 30"
      await press(popup, 'SL');
      await type(popup, 'journey.trainNumber', '12310');
      const { irctcData } = await stored(irctc); // the last field is still open
      assert.deepEqual(irctcData.journey, { from: 'New Delhi - NDLS', to: 'Patna - PNBE', date: inDays(2), class: 'SL', quota: 'TQ', trainNumber: '12310' });
      await popup.close();
    });

    test('leaves the text alone while it is typed, and tidies it afterwards', async () => {
      const popup = await open(irctc);
      await press(popup, 'Passengers');
      await type(popup, 'passenger.name', 'Asha ');
      assert.equal(await value(popup, 'passenger.name'), 'Asha ');
      await popup.cdp('Input.insertText', { text: ' Verma' });
      assert.equal(await value(popup, 'passenger.name'), 'Asha  Verma');
      await leave(popup);
      assert.equal(await value(popup, 'passenger.name'), 'Asha Verma');
      await press(popup, 'Contact and payment');
      await type(popup, 'contact.mobile', '+91 98765 43210');
      await leave(popup);
      assert.equal(await value(popup, 'contact.mobile'), '9876543210');
      await popup.close();
    });

    test('suggests stations, and completes a code or a name', async () => {
      const popup = await open(irctc);
      const offered = await popup.run(() => [...document.querySelector('[name="journey.from"]').list.options].map((o) => `${o.value} | ${o.label}`));
      assert.ok(offered.includes('Prayagraj - PRYJ | Allahabad'), 'finds a station by its old name');
      await type(popup, 'journey.from', 'ndls');
      await type(popup, 'journey.to', 'mumbai central');
      await leave(popup);
      assert.deepEqual([await value(popup, 'journey.from'), await value(popup, 'journey.to')], ['New Delhi - NDLS', 'Mumbai Central - MMCT']);
      assert.equal((await stored(irctc)).irctcData.journey.to, 'Mumbai Central - MMCT');
      await popup.close();
    });

    test('points out a code it does not know, and still takes it', async () => {
      const popup = await open(irctc);
      await type(popup, 'journey.from', 'shlt');
      await leave(popup);
      assert.equal(await problem(popup, 'journey.from'), 'Not in our list. IRCTC will look for the code SHLT.');
      assert.equal((await stored(irctc)).irctcData.journey.from, 'shlt');
      await popup.close();
    });

    test('swaps From and To', async () => {
      const popup = await open(irctc, saved());
      await popup.run(() => document.querySelector('[aria-label="Swap From and To"]').click());
      assert.deepEqual([await value(popup, 'journey.from'), await value(popup, 'journey.to')], ['MUMBAI CENTRAL - MMCT', 'NEW DELHI - NDLS']);
      assert.equal((await stored(irctc)).irctcData.journey.from, 'MUMBAI CENTRAL - MMCT');
      await popup.close();
    });

    test('takes a day from the strip or from the date field', async () => {
      const popup = await open(irctc);
      const days = () => popup.run(() => ({
        strip: document.querySelector('[type=radio][name="journey.date"]:checked')?.value ?? '', field: document.querySelector('[type=date]').value,
      }));
      await press(popup, showDate(inDays(1)).split(' ').slice(0, 2).join(' '));
      assert.deepEqual(await days(), { strip: inDays(1), field: inDays(1) });
      await popup.run((day) => { const field = document.querySelector('[type=date]'); field.value = day; field.dispatchEvent(new Event('input', { bubbles: true })); }, inDays(20));
      assert.deepEqual(await days(), { strip: '', field: inDays(20) });
      assert.equal((await stored(irctc)).irctcData.journey.date, inDays(20));
      await popup.close();
    });

    test('puts the trip on the board and counts down to the opening', async () => {
      const popup = await open(irctc, saved({ journey: { date: inDays(2), trainNumber: '12952' } }));
      assert.equal(await text(popup, '#board'), `12952 3A NEW DELHI MUMBAI CENTRAL ${showDate(inDays(2))}, Tatkal`);
      assert.match(await text(popup, '#clock'), /^AC booking opens tomorrow at 10:00 \d\d:\d\d:\d\d$/);
      const before = await text(popup, '#clock');
      await popup.until((old) => document.querySelector('#clock').textContent.replace(/\s+/g, ' ').trim() !== old, before);
      await press(popup, 'SL');
      assert.match(await text(popup, '#clock'), /^Non-AC booking opens tomorrow at 11:00/);
      await popup.close();
    });

    test('says what is left, but not before the user had a chance to enter it', async () => {
      const popup = await open(irctc);
      assert.equal(await status(popup, 'trip'), 'To fill in');
      assert.equal(await problem(popup, 'journey.from'), '');
      await type(popup, 'journey.from', '');
      await type(popup, 'journey.to', 'New Delhi - NDLS'); // From was left empty
      assert.equal(await problem(popup, 'journey.from'), 'Pick a station, or type its code, like NDLS.');
      assert.equal(await problem(popup, 'journey.class'), '');
      assert.equal(await status(popup, 'trip'), '3 to do');
      await press(popup, 'Passengers');
      await press(popup, 'Trip'); // now the whole page was seen
      assert.match(await problem(popup, 'journey.class'), /Choose a class/);
      await popup.close();
    });

    test('marks everything that is wrong in a trip that was saved before', async () => {
      const popup = await open(irctc, saved({ journey: { date: inDays(-1), class: '1A' } }));
      assert.equal(await problem(popup, 'journey.date'), 'This day has passed.');
      assert.match(await problem(popup, 'journey.class'), /does not cover/);
      assert.equal(await status(popup, 'trip'), '2 to do');
      assert.equal(await status(popup, 'passengers'), 'Ready');
      await popup.close();
    });
  });

  group('passengers', (irctc) => {
    test('takes as many passengers as the quota allows', async () => {
      const popup = await open(irctc, saved({ passengers: people('Asha Verma', 'Rohan Verma', 'Meera Verma') }));
      await press(popup, 'Passengers');
      assert.equal(await text(popup, '#about'), 'One ticket holds 4');
      await press(popup, 'Add passenger');
      await type(popup, 'passenger.name', 'Ravi Verma');
      assert.equal(await visible(popup, '#add'), false);
      assert.deepEqual((await stored(irctc)).irctcData.passengers.map((p) => p.name), ['Asha Verma', 'Rohan Verma', 'Meera Verma', 'Ravi Verma']);
      await press(popup, 'Trip');
      await popup.run(() => { const quota = document.querySelector('[name="journey.quota"]'); quota.value = 'GN'; quota.dispatchEvent(new Event('input', { bubbles: true })); });
      await press(popup, 'Passengers');
      assert.equal(await text(popup, '#about'), 'One ticket holds 6');
      assert.equal(await visible(popup, '#add'), true);
      await popup.close();
    });

    test('never saves a passenger who was added but not filled in', async () => {
      const popup = await open(irctc, saved({ passengers: people('Asha Verma') }));
      await press(popup, 'Passengers');
      await press(popup, 'Add passenger');
      assert.equal(await problem(popup, 'passenger.name'), '');
      await press(popup, 'Lower');
      assert.deepEqual((await stored(irctc)).irctcData.passengers.map((p) => p.name), ['Asha Verma']);
      await popup.close();
    });

    test('a press on a berth gives it to the passenger who is chosen', async () => {
      const popup = await open(irctc, saved({ passengers: people('Asha Verma', 'Rohan Verma') }));
      await press(popup, 'Passengers');
      await press(popup, 'Lower');
      await press(popup, 'R Rohan');
      await press(popup, 'Side upper');
      assert.deepEqual([await lyingOn(popup, 'LB'), await lyingOn(popup, 'SU'), await lyingOn(popup, '')], [['Asha Verma'], ['Rohan Verma'], []]);
      assert.deepEqual((await stored(irctc)).irctcData.passengers.map((p) => p.berth), ['LB', 'SU']);
      await press(popup, 'No preference');
      assert.deepEqual([await lyingOn(popup, 'SU'), await lyingOn(popup, '')], [[], ['Rohan Verma']]);
      await popup.close();
    });

    test('draws only the places the class has', async () => {
      const drawn = async (code) => {
        const popup = await open(irctc, saved({ journey: { class: code } }));
        await press(popup, 'Passengers');
        const codes = await popup.run(() => [...document.querySelectorAll('[name="passenger.berth"]')].filter((e) => e.closest('label').checkVisibility()).map((e) => e.value));
        await popup.close();
        return codes.sort();
      };
      assert.deepEqual(await drawn('3A'), ['', 'LB', 'MB', 'SL', 'SU', 'UB']);
      assert.deepEqual(await drawn('2A'), ['', 'LB', 'SL', 'SU', 'UB']);
      assert.deepEqual(await drawn('CC'), ['', 'WS']);
    });

    test('has a window for everybody who asks for one', async () => {
      const names = ['Asha', 'Rohan', 'Meera', 'Ravi', 'Kiran', 'Priya'];
      const popup = await open(irctc, saved({ journey: { class: 'CC' }, passengers: people(...names).map((p) => ({ ...p, berth: 'WS' })) }));
      await press(popup, 'Passengers');
      assert.deepEqual(await lyingOn(popup, 'WS'), names); // two more than a Tatkal ticket holds
      assert.equal(await problem(popup, 'passengers'), 'One ticket in this quota holds 4 passengers.');
      await popup.close();
    });

    test('says when a wish does not fit the class, and lets nobody disappear', async () => {
      const popup = await open(irctc, saved({ journey: { class: '2A' }, passengers: [{ ...people('Asha Verma')[0], berth: 'MB' }] }));
      await press(popup, 'Passengers');
      assert.equal(await problem(popup, 'passenger.berth'), '2A has no middle berth. Choose another place.');
      assert.deepEqual(await lyingOn(popup, ''), ['Asha Verma']);
      assert.equal(await status(popup, 'passengers'), '1 to do');
      await popup.close();
    });

    test('removes a passenger, and brings them back with Undo', async () => {
      const popup = await open(irctc, saved({ passengers: people('Asha Verma', 'Rohan Verma') }));
      await press(popup, 'Passengers');
      await press(popup, 'Remove Asha');
      assert.deepEqual((await stored(irctc)).irctcData.passengers.map((p) => p.name), ['Rohan Verma']);
      assert.equal(await value(popup, 'passenger.name'), 'Rohan Verma');
      assert.match(await text(popup, '#notice'), /^Asha Verma was removed\./);
      await press(popup, 'Undo');
      assert.deepEqual((await stored(irctc)).irctcData.passengers.map((p) => p.name), ['Asha Verma', 'Rohan Verma']);
      assert.equal(await value(popup, 'passenger.name'), 'Asha Verma');
      assert.equal(await visible(popup, '#notice'), false);
      await popup.close();
    });

    test('tells people with the same first name apart', async () => {
      const popup = await open(irctc, saved({ passengers: people('Asha Verma', 'Asha Rao', 'Rohan Verma') }));
      await press(popup, 'Passengers');
      const names = await popup.run(() => [...document.querySelectorAll('#people button')].filter((e) => e.checkVisibility()).map((e) => e.lastElementChild.textContent));
      assert.deepEqual(names, ['Asha Verma', 'Asha Rao', 'Rohan', 'Add passenger']);
      await popup.close();
    });

    test('shows a name as text, never as HTML', async () => {
      const evil = '<img src=x onerror="document.title = 1">';
      const popup = await open(irctc, saved({ passengers: people(evil) }), { [evil]: saved() });
      await press(popup, 'Passengers');
      await press(popup, 'Saved trips');
      assert.equal(await popup.run(() => document.querySelectorAll('img').length), 0);
      assert.match(await text(popup, '#kept'), /<img src=x/);
      await popup.close();
    });

    test('says beside the field what IRCTC would refuse', async () => {
      const popup = await open(irctc, saved({ passengers: people('Asha Verma') }));
      await press(popup, 'Passengers');
      await type(popup, 'passenger.name', "Asha D'Souza");
      assert.equal(await problem(popup, 'passenger.name'), ''); // not while it is typed
      await type(popup, 'passenger.age', '0');
      assert.equal(await problem(popup, 'passenger.name'), 'IRCTC accepts only letters and spaces.');
      await leave(popup);
      assert.equal(await problem(popup, 'passenger.age'), 'Enter an age from 1 to 125.');
      await type(popup, 'passenger.age', '34');
      assert.equal(await problem(popup, 'passenger.age'), ''); // gone as soon as it is right
      await popup.close();
    });

    test('takes a press on a berth even when it makes a message appear', async () => {
      const popup = await open(irctc, saved({ passengers: people('Asha Verma') }));
      await press(popup, 'Passengers');
      await type(popup, 'passenger.name', '123');
      const { x, y } = await popup.run(() => {
        const box = document.querySelector('[name="passenger.berth"][value="LB"]').closest('label').getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.bottom - 2 };
      });
      const mouse = (kind) => popup.cdp('Input.dispatchMouseEvent', { type: kind, x, y, button: 'left', clickCount: 1 });
      await mouse('mousePressed');
      await mouse('mouseReleased');
      await popup.until(() => document.querySelector('[data-problem="passenger.name"]').textContent);
      assert.deepEqual(await lyingOn(popup, 'LB'), ['123']);
      await popup.close();
    });

    test('keeps the ID out of the way, because IRCTC seldom asks for it', async () => {
      const popup = await open(irctc, saved({ passengers: people('Asha Verma') }));
      await press(popup, 'Passengers');
      assert.equal(await visible(popup, '[name="passenger.idNumber"]'), false);
      await press(popup, 'Indian');
      await type(popup, 'passenger.idNumber', '1234 5678 9012');
      await leave(popup);
      assert.equal(await value(popup, 'passenger.idNumber'), '9012');
      await popup.run(() => { const field = document.querySelector('[name="passenger.nationality"]'); field.value = 'FO'; field.dispatchEvent(new Event('input', { bubbles: true })); });
      assert.equal(await visible(popup, '[name="passenger.idNumber"]'), false); // IRCTC wants the passport then, from the user
      assert.deepEqual((await stored(irctc)).irctcData.passengers.map((p) => [p.nationality, p.idNumber]), [['FO', '']]);
      await popup.close();
    });
  });

  group('the rest', (irctc) => {
    test('asks for a UPI ID only when paying with UPI', async () => {
      const popup = await open(irctc);
      await press(popup, 'Contact and payment');
      assert.equal(await visible(popup, '[name="payment.upiId"]'), false);
      await press(popup, 'UPI');
      await type(popup, 'payment.upiId', 'asha.upi');
      await leave(popup);
      assert.equal(await problem(popup, 'payment.upiId'), 'A UPI ID looks like name@bank.');
      assert.equal(await status(popup, 'contact'), '1 to do');
      await type(popup, 'payment.upiId', 'asha@bank');
      assert.equal(await status(popup, 'contact'), 'Ready');
      await press(popup, 'Wallet');
      assert.equal(await visible(popup, '[name="payment.upiId"]'), false);
      await popup.close();
    });

    test('keeps a trip under a name, as version 1 did', async () => {
      const popup = await open(irctc, saved());
      await press(popup, 'Saved trips');
      await press(popup, 'Keep trip');
      assert.match(await text(popup, '#notice'), /name/);
      assert.equal((await stored(irctc)).profiles, undefined);
      await type(popup, 'keep-as', '  Home for Diwali ');
      await press(popup, 'Keep trip');
      assert.deepEqual((await stored(irctc)).profiles, { 'Home for Diwali': saved() });
      assert.match(await text(popup, '#kept li'), /^Home for Diwali 3A NEW DELHI MUMBAI CENTRAL 3 passengers/);
      assert.equal(await status(popup, 'saved'), '1');
      await popup.close();
    });

    test('goes back to a kept trip, but leaves the settings as they are', async () => {
      const office = saved({ journey: { from: 'Pune - PUNE' }, passengers: people('Ravi Rao'), settings: { username: 'ravi', reminders: true } });
      const now = saved({ settings: { username: 'asha', reminders: false } });
      const popup = await open(irctc, now, { Office: office });
      await press(popup, 'Saved trips');
      await press(popup, 'Use this trip');
      const { irctcData } = await stored(irctc);
      assert.deepEqual([irctcData.journey, irctcData.passengers], [office.journey, office.passengers]);
      assert.deepEqual(irctcData.settings, { ...now.settings, username: 'ravi' });
      assert.match(await text(popup, '#board'), /Pune/);
      await press(popup, 'Undo');
      assert.deepEqual((await stored(irctc)).irctcData, now);
      await popup.close();
    });

    test('deletes a kept trip, and replaces one of the same name, both with Undo', async () => {
      const old = saved({ passengers: people('Ravi Rao') });
      const popup = await open(irctc, saved(), { Office: old });
      await press(popup, 'Saved trips');
      await press(popup, 'Delete');
      assert.deepEqual((await stored(irctc)).profiles, {});
      await press(popup, 'Undo');
      assert.deepEqual((await stored(irctc)).profiles, { Office: old });
      await type(popup, 'keep-as', 'Office');
      await press(popup, 'Keep trip');
      assert.deepEqual((await stored(irctc)).profiles, { Office: saved() });
      await press(popup, 'Undo');
      assert.deepEqual((await stored(irctc)).profiles, { Office: old });
      await popup.close();
    });

    test('shows a reminder to try it', async () => {
      const popup = await open(irctc);
      await irctc.worker.run(() => { chrome.notifications.create = (id, { title }) => { globalThis.shown = title; }; });
      await press(popup, 'Settings');
      await press(popup, 'Try a reminder');
      await irctc.worker.until(() => globalThis.shown === 'Reminders work');
      assert.match(await text(popup, '#notice'), /reminder/i);
      await popup.close();
    });
  });

  // These use the real popup of the toolbar, with a page behind it.
  group('from the toolbar', (irctc) => {
    async function openOver(page) {
      const href = await page.run(() => location.href);
      const worker = await irctc.chrome.worker();
      await worker.run(async (address) => {
        const tab = (await chrome.tabs.query({})).find((t) => (t.url ?? 'about:blank') === address);
        await chrome.windows.update(tab.windowId, { focused: true });
        await chrome.action.openPopup({ windowId: tab.windowId });
      }, href);
      return find();
    }
    async function find() {
      for (let tries = 0; tries < 100; tries++) {
        const target = await popupTarget();
        if (target) {
          const popup = await irctc.chrome.attach(target.targetId);
          await popup.until(() => document.querySelector('#go')?.textContent);
          return popup;
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error('The popup did not open');
    }
    const popupTarget = async () => (await irctc.chrome.cdp('Target.getTargets')).targetInfos.find((t) => t.url.endsWith('/popup.html'));
    async function closed() {
      for (let tries = 0; tries < 100 && await popupTarget(); tries++) await new Promise((resolve) => setTimeout(resolve, 50));
      return !await popupTarget();
    }

    test('fills the IRCTC page behind it, and gets out of the way', async () => {
      await irctc.save(saved());
      const page = await irctc.open('nget', 'train-search');
      const popup = await openOver(page);
      assert.equal(await text(popup, '#go'), 'Fill this page');
      await press(popup, 'Fill this page');
      await irctc.result(page);
      assert.equal((await irctc.form(page)).to, 'MUMBAI CENTRAL - MMCT (MUMBAI)');
      assert.ok(await closed());
      await page.close();
    });

    test('fits a complete trip into the popup window without scrolling', async () => {
      await irctc.save(saved());
      const page = await irctc.open('nget', 'train-search');
      const popup = await openOver(page);
      for (const view of ['Trip', 'Passengers', 'Contact and payment', 'Saved trips', 'Settings']) {
        await press(popup, view);
        const size = await popup.run(() => {
          const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement;
          const part = [...document.querySelectorAll('main section')].find((e) => e.checkVisibility());
          return { sideways: scrollWidth - clientWidth, down: scrollHeight - clientHeight, part: [part.scrollWidth - part.clientWidth, part.scrollHeight - part.clientHeight] };
        });
        assert.deepEqual(size, { sideways: 0, down: 0, part: [0, 0] }, view);
      }
      await popup.close();
      await page.close();
    });

    test('asks for a trip when there is nothing to fill yet', async () => {
      const page = await irctc.open('nget', 'train-search');
      const popup = await openOver(page);
      await press(popup, 'Fill this page');
      assert.match(await text(popup, '#say'), /Enter your trip first/);
      await popup.close();
      await page.close();
    });

    test('opens IRCTC when another page is in front', async () => {
      await irctc.save(saved());
      const page = await irctc.chrome.open('https://example.test/');
      const popup = await openOver(page).catch(async () => { // its address is hidden from the extension
        const worker = await irctc.chrome.worker();
        await worker.run(async () => { const { id } = await chrome.windows.getLastFocused(); await chrome.action.openPopup({ windowId: id }); });
        return find();
      });
      assert.equal(await text(popup, '#go'), 'Open IRCTC');
      await press(popup, 'Open IRCTC');
      await irctc.worker.until(async () => (await chrome.tabs.query({ url: 'https://www.irctc.co.in/nget/train-search' })).length === 1);
      assert.ok(await closed());
      await page.close();
    });

    // Last, because it restarts the extension.
    test('asks to refresh a page that was open before the extension was updated', async () => {
      await irctc.save(saved());
      const page = await irctc.open('nget', 'contact-us');
      await irctc.worker.run(() => { setTimeout(() => chrome.runtime.reload(), 50); });
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const popup = await openOver(page);
      await press(popup, 'Fill this page');
      await popup.until(() => /Refresh the IRCTC page once/.test(document.querySelector('#say').textContent));
      await popup.close();
      await page.close();
    });
  });
});
