import test from 'node:test';
import assert from 'node:assert/strict';
import '../shared.js';

const {
  CLASSES, BERTHS, stationCode, stationName, today, addDays, showDate, openings, nextOpenings, countdown, clock, reminder, maxPassengers, berthsFor, clean, problems,
} = globalThis.Tatkal;

const ist = (text) => Date.parse(`${text}+05:30`);
const trip = (over = {}) => clean({
  journey: { from: 'NEW DELHI - NDLS', to: 'MUMBAI CENTRAL - MMCT', date: '2026-12-29', class: '3A', quota: 'TQ', ...over },
  passengers: [{ name: 'Asha Verma', age: '34', gender: 'F' }],
  contact: { mobile: '9876543210' },
});
const fieldsWithProblems = (data, now = ist('2026-12-20T12:00')) => problems(data, now).map((p) => p.field);

test('reads the station code from every way a station is written', () => {
  assert.equal(stationCode('NEW DELHI - NDLS'), 'NDLS');
  assert.equal(stationCode('NEW DELHI - NDLS (NEW DELHI)'), 'NDLS');
  assert.equal(stationCode('New Delhi (NDLS)'), 'NDLS');
  assert.equal(stationCode(' ndls '), 'NDLS');
  assert.equal(stationCode('HOWRAH JN-HWH'), 'HWH');
});

test('finds no station code in a plain name', () => {
  assert.equal(stationCode('New Delhi'), '');
  assert.equal(stationCode('Howrah'), '');
  assert.equal(stationCode(''), '');
});

test('gives the name of a station without its code', () => {
  assert.equal(stationName('NEW DELHI - NDLS'), 'NEW DELHI');
  assert.equal(stationName('New Delhi (NDLS)'), 'New Delhi');
  assert.equal(stationName('HOWRAH JN-HWH'), 'HOWRAH JN');
  assert.equal(stationName('ndls'), 'NDLS');
  assert.equal(stationName('New Delhi'), 'New Delhi');
  assert.equal(stationName(''), '');
});

test('counts days in Indian time, wherever the computer is', () => {
  assert.equal(today(Date.parse('2026-12-27T18:29:00Z')), '2026-12-27');
  assert.equal(today(Date.parse('2026-12-27T18:31:00Z')), '2026-12-28');
});

test('adds days across the end of a year', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
});

test('shows a date in words', () => {
  assert.equal(showDate('2026-12-29'), 'Tue 29 Dec');
});

test('Tatkal opens the day before the journey, 10:00 for AC and 11:00 for the rest', () => {
  assert.deepEqual(openings(trip({ class: '3A' }).journey), [{ group: 'AC', at: ist('2026-12-28T10:00') }]);
  assert.deepEqual(openings(trip({ class: 'SL' }).journey), [{ group: 'Non-AC', at: ist('2026-12-28T11:00') }]);
});

test('a trip without a class has both opening times', () => {
  assert.deepEqual(openings(trip({ class: '' }).journey).map((o) => o.at), [ist('2026-12-28T10:00'), ist('2026-12-28T11:00')]);
});

test('there is no opening time without a date, for another quota, or for First AC', () => {
  assert.deepEqual(openings(trip({ date: '' }).journey), []);
  assert.deepEqual(openings(trip({ quota: 'GN' }).journey), []);
  assert.deepEqual(openings(trip({ class: '1A' }).journey), []);
});

test('without a trip, the next opening times are today or tomorrow', () => {
  assert.deepEqual(nextOpenings(ist('2026-12-28T10:30')), [
    { group: 'AC', at: ist('2026-12-29T10:00') },
    { group: 'Non-AC', at: ist('2026-12-28T11:00') },
  ]);
});

test('Tatkal tickets hold 4 people, other tickets 6', () => {
  assert.equal(maxPassengers('TQ'), 4);
  assert.equal(maxPassengers('PT'), 4);
  assert.equal(maxPassengers('GN'), 6);
});

test('fills in everything that is missing from saved data', () => {
  assert.deepEqual(clean(null), {
    journey: { from: '', to: '', date: '', class: '', quota: 'TQ', trainNumber: '' },
    passengers: [],
    contact: { mobile: '', autoUpgrade: false, optOutInsurance: true },
    payment: { method: '', upiId: '' },
    settings: { username: '', autoFillLogin: true, highlightButtons: true, reminders: true, enableSounds: false },
  });
});

test('keeps what version 1 saved', () => {
  const saved = clean({
    journey: { from: 'NEW DELHI - NDLS', to: 'MUMBAI CENTRAL - MMCT', date: '2026-12-29', class: '3A', quota: 'PT', trainNumber: '12952' },
    passengers: [{ name: 'Asha Verma', age: '34', gender: 'F', berth: 'LB', idType: 'Aadhaar', idNumber: '', nationality: 'IN', food: true }],
    contact: { mobile: '9876543210', autoUpgrade: true, optOutInsurance: false },
    payment: { method: 'upi', upiId: 'asha@bank' },
    settings: { username: 'asha', autoFillLogin: false, highlightButtons: false, autoDismissAlerts: true, enableSounds: true },
  });
  assert.deepEqual(saved.journey, { from: 'NEW DELHI - NDLS', to: 'MUMBAI CENTRAL - MMCT', date: '2026-12-29', class: '3A', quota: 'PT', trainNumber: '12952' });
  assert.deepEqual(saved.passengers, [{ name: 'Asha Verma', age: '34', gender: 'F', berth: 'LB', food: 'V', nationality: 'IN', idType: 'Aadhaar', idNumber: '' }]);
  assert.deepEqual(saved.contact, { mobile: '9876543210', autoUpgrade: true, optOutInsurance: false });
  assert.deepEqual(saved.payment, { method: 'upi', upiId: 'asha@bank' });
  assert.deepEqual(saved.settings, { username: 'asha', autoFillLogin: false, highlightButtons: false, reminders: true, enableSounds: true });
});

test('keeps only the last 4 characters of an Indian ID, which is all IRCTC asks for', () => {
  const [asha, tom] = clean({
    passengers: [
      { name: 'Asha', idType: 'Aadhaar', idNumber: '1111 2222 3456', nationality: 'IN' },
      { name: 'Tom', idType: 'Passport', idNumber: 'P1234567', nationality: 'FO' },
    ],
  }).passengers;
  assert.equal(asha.idNumber, '3456');
  assert.equal(tom.idNumber, ''); // IRCTC asks foreigners itself, so a passport number is of no use here
});

test('tidies a mobile number written with spaces or a country code', () => {
  assert.equal(clean({ contact: { mobile: '+91 98765 43210' } }).contact.mobile, '9876543210');
  assert.equal(clean({ contact: { mobile: '098765-43210' } }).contact.mobile, '9876543210');
});

test('knows which berths a class has', () => {
  assert.deepEqual(berthsFor('3A'), ['LB', 'MB', 'UB', 'SL', 'SU']);
  assert.deepEqual(berthsFor('SL'), ['LB', 'MB', 'UB', 'SL', 'SU']);
  assert.deepEqual(berthsFor('2A'), ['LB', 'UB', 'SL', 'SU']);
  assert.deepEqual(berthsFor('1A'), ['LB', 'UB']);
  assert.deepEqual(berthsFor('CC'), ['WS']);
  assert.deepEqual(berthsFor('2S'), ['WS']);
  assert.deepEqual(berthsFor(''), ['LB', 'MB', 'UB', 'SL', 'SU']); // no class chosen yet
  for (const { code } of CLASSES) for (const berth of berthsFor(code)) assert.ok(BERTHS.some((b) => b.code === berth), `${code} ${berth}`);
});

test('notices a berth that the chosen class does not have', () => {
  const wish = (berth, code) => {
    const data = trip({ class: code });
    data.passengers[0].berth = berth;
    return problems(data, ist('2026-12-20T12:00'));
  };
  assert.deepEqual(wish('MB', '3A'), []);
  assert.deepEqual(wish('MB', '2A'), [{ field: 'passengers.0.berth', message: '2A has no middle berth. Choose another place.' }]);
  assert.deepEqual(wish('LB', 'CC'), [{ field: 'passengers.0.berth', message: 'CC has no lower berth. Choose another place.' }]);
  assert.deepEqual(wish('WS', 'SL'), [{ field: 'passengers.0.berth', message: 'SL has no window seats. Choose another place.' }]);
  assert.deepEqual(wish('', '2A'), []);
});

test('finds no problem in a complete trip', () => {
  assert.deepEqual(problems(trip(), ist('2026-12-20T12:00')), []);
});

test('says what is missing from an empty trip', () => {
  assert.deepEqual(fieldsWithProblems(clean(null)), ['journey.from', 'journey.to', 'journey.date', 'journey.class', 'passengers']);
});

test('notices a journey date that has passed in India', () => {
  assert.deepEqual(fieldsWithProblems(trip(), ist('2026-12-29T23:59')), []);
  assert.deepEqual(fieldsWithProblems(trip(), ist('2026-12-30T00:01')), ['journey.date']);
});

test('notices the same station twice, and a station without a code', () => {
  assert.deepEqual(fieldsWithProblems(trip({ to: 'New Delhi (NDLS)' })), ['journey.to']);
  assert.deepEqual(fieldsWithProblems(trip({ from: 'New Delhi' })), ['journey.from']);
});

test('notices First AC with a Tatkal quota, but not with another quota', () => {
  assert.deepEqual(fieldsWithProblems(trip({ class: '1A' })), ['journey.class']);
  assert.deepEqual(fieldsWithProblems(trip({ class: '1A', quota: 'GN' })), []);
});

test('notices a train number that is not 5 digits', () => {
  assert.deepEqual(fieldsWithProblems(trip({ trainNumber: '1295' })), ['journey.trainNumber']);
});

test('notices passenger details that IRCTC would refuse', () => {
  const data = trip();
  data.passengers = clean({
    passengers: [
      { name: 'Asha Verma', age: '34', gender: 'F' },
      { name: "D'Souza 2", age: '34', gender: 'M' },
      { name: '', age: '0', gender: '' },
      { name: 'Ravi', age: '126', gender: 'M' },
    ],
  }).passengers;
  assert.deepEqual(fieldsWithProblems(data), ['passengers.1.name', 'passengers.2.name', 'passengers.2.age', 'passengers.2.gender', 'passengers.3.age']);
});

test('notices more people than one ticket holds', () => {
  const data = trip();
  data.passengers = Array.from({ length: 5 }, (_, i) => ({ ...data.passengers[0], name: `Asha ${'ABCDE'[i]}` }));
  assert.deepEqual(fieldsWithProblems(data), ['passengers']);
  data.journey.quota = 'GN';
  assert.deepEqual(fieldsWithProblems(data), []);
});

test('notices a mobile number that cannot be Indian, and a broken UPI ID', () => {
  const data = trip();
  data.contact.mobile = '5812345670';
  data.payment = { method: 'upi', upiId: 'asha' };
  assert.deepEqual(fieldsWithProblems(data), ['contact.mobile', 'payment.upiId']);
});

test('every class says whether it is AC', () => {
  assert.deepEqual(CLASSES.filter((c) => c.ac).map((c) => c.code), ['3A', '3E', '2A', '1A', 'CC', 'EC']);
  assert.deepEqual(CLASSES.filter((c) => !c.ac).map((c) => c.code), ['SL', '2S']);
});

test('counts down in hours, minutes and seconds, and in days when it is far away', () => {
  const HOUR = 3_600_000;
  assert.equal(countdown(754_000), '00:12:34');
  assert.equal(countdown(36 * HOUR), '36:00:00');
  assert.equal(countdown(1), '00:00:01'); // never 00:00:00 before it is open
  assert.equal(countdown(0), '00:00:00');
  assert.equal(countdown(3 * 24 * HOUR + 5 * HOUR), '3 days');
});

test('says when booking opens for the trip, and how long that is', () => {
  const at = (time, over) => clock(trip({ date: '2026-12-29', class: '3A', ...over }).journey, ist(time));
  assert.deepEqual(at('2026-12-28T09:47:26'), { title: 'AC booking opens today at 10:00', times: [{ label: '', time: '00:12:34' }] });
  assert.deepEqual(at('2026-12-27T22:00'), { title: 'AC booking opens tomorrow at 10:00', times: [{ label: '', time: '12:00:00' }] });
  assert.deepEqual(at('2026-12-25T09:00'), { title: 'AC booking opens Mon 28 Dec at 10:00', times: [{ label: '', time: '3 days' }] });
  assert.deepEqual(at('2026-12-28T09:47:26', { class: 'SL' }).title, 'Non-AC booking opens today at 11:00');
  assert.deepEqual(at('2026-12-28T10:00'), { title: 'AC booking opened today at 10:00', times: [{ label: '', time: 'Open' }] });
  assert.deepEqual(at('2026-12-29T06:00'), { title: 'AC booking opened yesterday at 10:00', times: [{ label: '', time: 'Open' }] });
});

test('shows both opening times while no class is chosen', () => {
  const { title, times } = clock(trip({ class: '' }).journey, ist('2026-12-28T10:30'));
  assert.equal(title, 'Tatkal for Tue 29 Dec');
  assert.deepEqual(times, [{ label: 'AC, today 10:00', time: 'Open' }, { label: 'Non-AC, today 11:00', time: '00:30:00' }]);
});

test('shows the next opening times while no day is chosen', () => {
  const at = (over) => clock(trip({ date: '', ...over }).journey, ist('2026-12-28T10:30'));
  assert.deepEqual(at({ class: '' }), {
    title: 'Next Tatkal openings',
    times: [{ label: 'AC, tomorrow 10:00', time: '23:30:00' }, { label: 'Non-AC, today 11:00', time: '00:30:00' }],
  });
  assert.deepEqual(at({ class: 'SL' }), { title: 'Next Tatkal opening', times: [{ label: 'Non-AC, today 11:00', time: '00:30:00' }] });
});

test('says why there is no opening time to wait for', () => {
  const at = (over) => clock(trip(over).journey, ist('2026-12-28T09:00'));
  assert.deepEqual(at({ quota: 'GN' }), { title: 'The General quota has no Tatkal opening.', times: [] });
  assert.deepEqual(at({ class: '1A' }), { title: 'Tatkal does not cover AC First Class.', times: [] });
  assert.deepEqual(at({ date: '2026-12-27' }), { title: 'Sun 27 Dec has passed. Choose a new day.', times: [] });
});

test('words a reminder for the moment it is shown', () => {
  const { journey } = trip({ date: '2026-12-29', class: '3A' });
  const [opening] = openings(journey);
  const at = (time) => reminder(opening, journey, ist(`2026-12-28T${time}`));

  assert.deepEqual(at('09:55'), {
    title: 'Tatkal opens in 5 minutes',
    message: 'AC classes open at 10:00. Sign in to IRCTC now.\nNEW DELHI - NDLS to MUMBAI CENTRAL - MMCT, Tue 29 Dec',
  });
  assert.equal(at('09:59').title, 'Tatkal opens in 1 minute');
  assert.deepEqual(at('10:00'), {
    title: 'Tatkal is open',
    message: 'AC classes opened at 10:00.\nNEW DELHI - NDLS to MUMBAI CENTRAL - MMCT, Tue 29 Dec',
  });
  assert.equal(at('10:20').title, 'Tatkal is open'); // the computer was asleep at 10:00
  assert.equal(at('10:31'), null); // too late to be of use
  assert.equal(at('09:40'), null); // an alarm for a trip that has changed since
  assert.equal(
    reminder(opening, { ...journey, to: '' }, ist('2026-12-28T10:00')).message,
    'AC classes opened at 10:00.\nTue 29 Dec',
  );
});
