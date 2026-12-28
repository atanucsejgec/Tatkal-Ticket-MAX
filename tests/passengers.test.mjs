import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { SITES, saved, start } from './irctc.mjs';

const PAGE = 'booking/psgninput';
const UPI = '2';
const CARDS = '1';

let irctc;
before(async () => { irctc = await start(); });
after(() => irctc.close());

for (const [site, name] of SITES) describe(name, { concurrency: 5 }, () => {
  const newSite = site === 'eticket';
  const people = (form) => form.passengers.map((p) => [p.name, String(p.age), p.gender, p.berth].join(' '));
  const notes = (result) => Object.fromEntries(result.rows.filter((row) => row.note).map((row) => [row.label, row.note]));
  const one = (over) => ({ passengers: [{ name: 'Asha Verma', age: '34', gender: 'F', ...over }] });

  test('fills every passenger, and makes room for them', async () => {
    const page = await irctc.open(site, PAGE);
    const result = await irctc.fill(page, saved());
    assert.deepEqual(people(await irctc.form(page)), ['Asha Verma 34 F LB', 'Rohan Verma 37 M UB', 'Meera Verma 62 F ']);
    assert.deepEqual(notes(result), {});
    await page.close();
  });

  test('works in Hindi', async () => {
    const page = await irctc.open(site, `${PAGE}?lang=hi`);
    const result = await irctc.fill(page, saved());
    assert.deepEqual(people(await irctc.form(page)), ['Asha Verma 34 F LB', 'Rohan Verma 37 M UB', 'Meera Verma 62 F ']);
    assert.deepEqual(notes(result), {});
    await page.close();
  });

  test('adds nobody twice when it is used again', async () => {
    const page = await irctc.open(site, PAGE);
    await irctc.fill(page, saved());
    await irctc.fill(page, saved());
    assert.deepEqual(people(await irctc.form(page)), ['Asha Verma 34 F LB', 'Rohan Verma 37 M UB', 'Meera Verma 62 F ']);
    await page.close();
  });

  test('adds two people with the same name', async () => {
    const page = await irctc.open(site, PAGE);
    const twins = saved({ passengers: [{ name: 'Asha Verma', age: '34', gender: 'F' }, { name: 'Asha Verma', age: '61', gender: 'F' }] });
    await irctc.fill(page, twins);
    await irctc.fill(page, twins);
    assert.deepEqual((await irctc.form(page)).passengers.map((p) => String(p.age)), ['34', '61']);
    await page.close();
  });

  test('keeps a passenger who was entered by hand', async () => {
    const page = await irctc.open(site, `${PAGE}?typed=Ravi+Kumar`);
    await irctc.fill(page, saved(one()));
    assert.deepEqual((await irctc.form(page)).passengers.map((p) => p.name), ['Ravi Kumar', 'Asha Verma']);
    await page.close();
  });

  test('says who did not fit on the ticket', async () => {
    const page = await irctc.open(site, `${PAGE}?max=2`);
    const result = await irctc.fill(page, saved());
    assert.equal((await irctc.form(page)).passengers.length, 2);
    assert.deepEqual(Object.keys(notes(result)), ['Meera Verma']);
    await page.close();
  });

  test('passes on what IRCTC says about a name', async () => {
    const page = await irctc.open(site, PAGE);
    const result = await irctc.fill(page, saved(one({ name: "Asha D'Souza" })));
    assert.match(notes(result)["Asha D'Souza"], /^IRCTC says: Name should contain only alphabets and space\.( |$)/);
    await page.close();
  });

  test('enters a passenger with only a name saved, and asks for the rest', async () => {
    const page = await irctc.open(site, PAGE);
    const result = await irctc.fill(page, saved({ passengers: [{ name: 'Asha Verma' }] }));
    assert.deepEqual((await irctc.form(page)).passengers.map((p) => p.name), ['Asha Verma']);
    assert.match(notes(result)['Asha Verma'], /^Enter the age\. Choose the gender\./);
    assert.doesNotMatch(notes(result)['Asha Verma'], /child/);
    await page.close();
  });

  test('leaves out a passenger without a name, and says which one', async () => {
    const page = await irctc.open(site, PAGE);
    const result = await irctc.fill(page, saved({ passengers: [{ name: '', age: '37', gender: 'M' }, { name: 'Asha Verma', age: '34', gender: 'F' }] }));
    assert.deepEqual((await irctc.form(page)).passengers.map((p) => p.name), ['Asha Verma']);
    assert.match(notes(result)['Passenger 1'], /name/);
    await page.close();
  });

  test('says when a berth is not offered, and fills the rest', async () => {
    const page = await irctc.open(site, PAGE);
    const result = await irctc.fill(page, saved(one({ berth: 'MB' })));
    assert.deepEqual(people(await irctc.form(page)), ['Asha Verma 34 F ']);
    assert.match(notes(result)['Asha Verma'], /Middle/);
    await page.close();
  });

  for (const language of ['en', 'hi']) test(`asks for a window seat in a chair car (${language})`, async () => {
    const page = await irctc.open(site, `${PAGE}?chair&lang=${language}`);
    const result = await irctc.fill(page, saved({ ...one({ berth: 'WS' }), journey: { class: 'CC' } }));
    assert.deepEqual(people(await irctc.form(page)), ['Asha Verma 34 F WS']);
    assert.deepEqual(notes(result), {});
    await page.close();
  });

  test('points out that IRCTC books a berth for a child', async () => {
    const page = await irctc.open(site, PAGE);
    const result = await irctc.fill(page, saved(one({ age: '9' })));
    assert.match(notes(result)['Asha Verma'], /berth/);
    await page.close();
  });

  test('chooses the meal when the train serves food', async () => {
    const page = await irctc.open(site, `${PAGE}?food`);
    await irctc.fill(page, saved(one({ food: 'N' })));
    assert.equal((await irctc.form(page)).passengers[0].food, 'N');
    await page.close();
  });

  test('fills the ID card only when the page asks for it', async () => {
    const page = await irctc.open(site, `${PAGE}?id`);
    await irctc.fill(page, saved(one({ idType: 'PAN', idNumber: 'ABCDE1234F' })));
    const [{ card, cardNumber }] = (await irctc.form(page)).passengers;
    assert.deepEqual({ card, cardNumber }, { card: 'PANCARD', cardNumber: '234F' });
    await page.close();
  });

  test('fills the mobile number', async () => {
    const page = await irctc.open(site, PAGE);
    await irctc.fill(page, saved(one()));
    assert.equal((await irctc.form(page)).mobile, '9876543210');
    await page.close();
  });

  test('keeps the mobile number of the IRCTC account when no other one is saved', async () => {
    const page = await irctc.open(site, PAGE);
    const before = await irctc.form(page);
    const result = await irctc.fill(page, saved({ ...one(), contact: { mobile: '' } }));
    assert.equal((await irctc.form(page)).mobile, before.mobile);
    assert.deepEqual(notes(result), {});
    await page.close();
  });

  test('sets auto-upgrade, no insurance and UPI', async () => {
    const page = await irctc.open(site, PAGE);
    await irctc.fill(page, saved({ ...one(), contact: { autoUpgrade: true, optOutInsurance: true }, payment: { method: 'upi' } }));
    const { autoUpgrade, insurance, payment } = await irctc.form(page);
    assert.deepEqual({ autoUpgrade, insurance, payment }, { autoUpgrade: true, insurance: false, payment: UPI });
    await page.close();
  });

  test('leaves insurance and payment as they are when nothing is saved about them', async () => {
    const page = await irctc.open(site, PAGE);
    const before = await irctc.form(page);
    await irctc.fill(page, saved({ ...one(), contact: { optOutInsurance: false } }));
    await page.until(() => window.form.insurance); // IRCTC's own choice
    assert.equal((await irctc.form(page)).payment, before.payment);
    await page.close();
  });

  test('takes cards, net banking and wallets as one choice, like IRCTC does', async () => {
    const page = await irctc.open(site, PAGE);
    await irctc.fill(page, saved({ ...one(), payment: { method: 'netbanking' } }));
    assert.equal((await irctc.form(page)).payment, CARDS);
    await page.close();
  });

  test('fills the rest when IRCTC has changed one part of the page', async () => {
    const page = await irctc.open(site, `${PAGE}?gone=${encodeURIComponent('#mobileNumber, #additionalMobileNumber')}`);
    const result = await irctc.fill(page, saved({ payment: { method: 'upi' } }));
    const form = await irctc.form(page);
    assert.deepEqual([form.passengers.length, form.payment], [3, UPI]);
    assert.match(notes(result).Mobile, /yourself/);
    await page.close();
  });

  test('presses only the buttons that add a passenger', async () => {
    const page = await irctc.open(site, PAGE);
    const result = await irctc.fill(page, saved());
    assert.deepEqual([...new Set(await irctc.pressed(page))], newSite ? ['new passenger', 'add'] : ['add']);
    assert.match(result.next, newSite ? /Calculate Fare/ : /Continue/);
    await page.close();
  });
});

// Entering a foreigner as Indian can have legal consequences, so nobody may slip through as one.
const foreigner = { name: 'Tom Hill', age: '40', gender: 'M', nationality: 'FO' };

test('classic site: clears the nationality of a foreign passenger, so IRCTC asks for it', async () => {
  const page = await irctc.open('nget', PAGE);
  const result = await irctc.fill(page, saved({ passengers: [foreigner] }));
  assert.equal((await irctc.form(page)).passengers[0].nationality, '');
  assert.match(result.rows[0].note, /nationality/);
  await page.close();
});

test('new site: adds a foreign passenger last, and leaves that form open for the user', async () => {
  const page = await irctc.open('eticket', PAGE);
  const result = await irctc.fill(page, saved({ passengers: [foreigner, { name: 'Asha Verma', age: '34', gender: 'F' }] }));
  assert.equal(await page.run(() => document.querySelector('#bdo-passengerName').value), 'Tom Hill');
  assert.match(result.rows.find((row) => row.label === 'Tom Hill').note, /nationality/);
  assert.deepEqual(await irctc.pressed(page), ['new passenger', 'add', 'new passenger']);
  await page.close();
});

test('new site: does the rest once the open form is finished', async () => {
  const page = await irctc.open('eticket', PAGE);
  const data = saved({ passengers: [{ name: 'Asha Verma', age: '34', gender: 'F' }, foreigner], contact: { optOutInsurance: true } });
  const first = await irctc.fill(page, data);
  assert.match(first.next, /open form.*fill again/i);
  assert.equal((await irctc.form(page)).mobile, '');

  await page.run(() => document.querySelector('.ap-add-btn').click()); // what the user does
  await page.until(() => !document.querySelector('.add-passenger-dialog'));
  const second = await irctc.fill(page, data);
  const form = await irctc.form(page);
  assert.deepEqual(form.passengers.map((p) => p.name), ['Asha Verma', 'Tom Hill']);
  assert.deepEqual([form.mobile, form.insurance], ['9876543210', false]);
  assert.match(second.next, /Calculate Fare/);
  await page.close();
});

test('new site: never overwrites a form the user is typing in', async () => {
  const page = await irctc.open('eticket', PAGE);
  await page.run(() => document.querySelector('.pf-btn--primary').click());
  await page.until(() => document.querySelector('#bdo-passengerName'));
  await page.run(() => { const name = document.querySelector('#bdo-passengerName'); name.value = 'Ravi Kumar'; name.dispatchEvent(new Event('input')); });
  const result = await irctc.fill(page, saved());
  assert.equal(await page.run(() => document.querySelector('#bdo-passengerName').value), 'Ravi Kumar');
  assert.match(result.next, /open form.*fill again/i);
  await page.close();
});

test('classic site: says when auto-upgrade is not offered, which the user need not check', async () => {
  const page = await irctc.open('nget', `${PAGE}?noupgrade`);
  const result = await irctc.fill(page, saved({ contact: { autoUpgrade: true } }));
  assert.deepEqual(result.rows.find((row) => row.label === 'Auto-upgrade'), { label: 'Auto-upgrade', value: 'Not offered on this train', note: '' });
  await page.close();
});

test('new site: stops at a passenger IRCTC refuses, and says who is still missing', async () => {
  const page = await irctc.open('eticket', PAGE);
  const result = await irctc.fill(page, saved({ passengers: [
    { name: "Asha D'Souza", age: '34', gender: 'F' },
    { name: 'Rohan Verma', age: '37', gender: 'M' },
  ] }));
  assert.equal(await page.run(() => document.querySelector('#bdo-passengerName').value), "Asha D'Souza");
  assert.match(result.rows.find((row) => row.label === 'Rohan Verma').note, /not added yet/i);
  await page.close();
});
