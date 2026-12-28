'use strict';

/*
 * Tatkal facts and rules shared by the popup, the page script and the reminders.
 * A date is always a 'YYYY-MM-DD' string in Indian time, wherever the computer is.
 */
globalThis.Tatkal = (() => {
  const THREE_TIERS = ['LB', 'MB', 'UB', 'SL', 'SU'];
  const TWO_TIERS = ['LB', 'UB', 'SL', 'SU'];
  const SEATS = ['WS'];
  const CLASSES = [
    { code: '3A', name: 'AC 3 Tier', ac: true, berths: THREE_TIERS },
    { code: '3E', name: 'AC 3 Economy', ac: true, berths: THREE_TIERS },
    { code: '2A', name: 'AC 2 Tier', ac: true, berths: TWO_TIERS },
    { code: '1A', name: 'AC First Class', ac: true, berths: ['LB', 'UB'], tatkal: false },
    { code: 'CC', name: 'AC Chair Car', ac: true, berths: SEATS },
    { code: 'EC', name: 'Executive Chair Car', ac: true, berths: SEATS },
    { code: 'SL', name: 'Sleeper', ac: false, berths: THREE_TIERS },
    { code: '2S', name: 'Second Sitting', ac: false, berths: SEATS },
  ];
  const QUOTAS = [
    { code: 'TQ', name: 'Tatkal', tatkal: true },
    { code: 'PT', name: 'Premium Tatkal', tatkal: true },
    { code: 'GN', name: 'General' },
    { code: 'LD', name: 'Ladies' },
    { code: 'SS', name: 'Lower berth / senior citizen' },
  ];
  const GENDERS = [
    { code: 'F', name: 'Female' },
    { code: 'M', name: 'Male' },
    { code: 'T', name: 'Transgender' },
  ];
  const BERTHS = [
    { code: '', name: 'No preference' },
    { code: 'LB', name: 'Lower' },
    { code: 'MB', name: 'Middle' },
    { code: 'UB', name: 'Upper' },
    { code: 'SL', name: 'Side lower' },
    { code: 'SU', name: 'Side upper' },
    { code: 'WS', name: 'Window seat' },
  ];
  const FOODS = [
    { code: '', name: 'No food' },
    { code: 'V', name: 'Veg' },
    { code: 'N', name: 'Non-veg' },
    { code: 'J', name: 'Jain' },
    { code: 'F', name: 'Veg, diabetic' },
    { code: 'G', name: 'Non-veg, diabetic' },
  ];
  const ID_CARDS = [
    { code: 'Aadhaar', name: 'Aadhaar' },
    { code: 'PAN', name: 'PAN card' },
    { code: 'Passport', name: 'Passport' },
    { code: 'VoterID', name: 'Voter ID' },
    { code: 'DrivingLicense', name: 'Driving licence' },
  ];
  const PAYMENTS = [
    { code: '', name: 'Choose on IRCTC' },
    { code: 'upi', name: 'UPI / BHIM' },
    { code: 'cards', name: 'Card' },
    { code: 'netbanking', name: 'Net banking' },
    { code: 'wallet', name: 'Wallet' },
    { code: 'irctc-ipay', name: 'IRCTC iPay' },
  ];

  const find = (list, code) => list.find((item) => item.code === code);
  const isTatkal = (quota) => Boolean(find(QUOTAS, quota)?.tatkal);
  const maxPassengers = (quota) => (isTatkal(quota) ? 4 : 6);
  const berthsFor = (code) => find(CLASSES, code)?.berths ?? THREE_TIERS;

  /** The name and the code in 'NEW DELHI - NDLS', 'NEW DELHI - NDLS (NEW DELHI)', 'New Delhi (NDLS)' or 'ndls'. */
  function readStation(station) {
    const text = station.trim();
    const [, name, code] = text.match(/^(.*?)\s*-\s*([a-z]{1,5})(?:\s*\(.*\))?$/i)
      ?? text.match(/^(.*?)\s*\(([a-z]{1,5})\)$/i)
      ?? (/^[a-z]{1,5}$/i.test(text) ? [text, text.toUpperCase(), text] : [text, text, '']);
    return { name, code: code.toUpperCase() };
  }
  const stationCode = (station) => readStation(station).code;
  const stationName = (station) => readStation(station).name;

  // ---- Dates ----
  const INDIA = 5.5 * 60 * 60 * 1000; // ahead of UTC all year
  const today = (now = Date.now()) => new Date(now + INDIA).toISOString().slice(0, 10);
  const addDays = (date, days) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
  const at = (date, hour) => Date.parse(`${date}T${hour}:00:00+05:30`);

  function showDate(date) {
    const day = new Date(date);
    const name = (options) => day.toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
    return `${name({ weekday: 'short' })} ${day.getUTCDate()} ${name({ month: 'short' })}`;
  }

  // ---- Opening times ----
  const OPENINGS = [
    { group: 'AC', ac: true, hour: 10 },
    { group: 'Non-AC', ac: false, hour: 11 },
  ];

  /** When Tatkal opens for this trip: the day before the journey. */
  function openings({ date, class: code, quota }) {
    const travelClass = find(CLASSES, code);
    if (!date || !isTatkal(quota) || travelClass?.tatkal === false) return [];
    return OPENINGS
      .filter(({ ac }) => !travelClass || travelClass.ac === ac)
      .map(({ group, hour }) => ({ group, at: at(addDays(date, -1), hour) }));
  }

  /** The next 10:00 and the next 11:00, for when no trip is saved. */
  function nextOpenings(now = Date.now()) {
    return OPENINGS.map(({ group, hour }) => {
      const opensToday = at(today(now), hour);
      return { group, at: opensToday > now ? opensToday : at(addDays(today(now), 1), hour) };
    });
  }

  /** '00:12:34' until something opens, or '3 days' when it is more than two days away. */
  function countdown(ms) {
    const seconds = Math.ceil(Math.max(ms, 0) / 1000);
    const hours = Math.floor(seconds / 3600);
    if (hours >= 48) return `${Math.floor(hours / 24)} days`;
    return [hours, Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
  }

  const showTime = (moment) => new Date(moment + INDIA).toISOString().slice(11, 16);

  /** What to show about the opening of booking: a line of text, and one or two countdowns. */
  function clock(journey, now = Date.now()) {
    const { date, quota } = journey;
    const travelClass = find(CLASSES, journey.class);
    if (!isTatkal(quota)) return { title: `The ${find(QUOTAS, quota).name} quota has no Tatkal opening.`, times: [] };
    if (travelClass?.tatkal === false) return { title: `Tatkal does not cover ${travelClass.name}.`, times: [] };
    if (date && date < today(now)) return { title: `${showDate(date)} has passed. Choose a new day.`, times: [] };

    const list = date ? openings(journey)
      : nextOpenings(now).filter(({ group }) => !travelClass || travelClass.ac === (group === 'AC'));
    const time = (opensAt) => (opensAt > now ? countdown(opensAt - now) : 'Open');
    const day = (opensAt) => ({
      [addDays(today(now), -1)]: 'yesterday', [today(now)]: 'today', [addDays(today(now), 1)]: 'tomorrow',
    })[today(opensAt)] ?? showDate(today(opensAt));

    if (date && list.length === 1) {
      const [{ group, at: opensAt }] = list;
      return {
        title: `${group} booking ${opensAt > now ? 'opens' : 'opened'} ${day(opensAt)} at ${showTime(opensAt)}`,
        times: [{ label: '', time: time(opensAt) }],
      };
    }
    return {
      title: date ? `Tatkal for ${showDate(date)}` : `Next Tatkal opening${list.length > 1 ? 's' : ''}`,
      times: list.map(({ group, at: opensAt }) => ({ label: `${group}, ${day(opensAt)} ${showTime(opensAt)}`, time: time(opensAt) })),
    };
  }

  /** What to tell the user about an opening right now, or null when it is too early or too late to be of use. */
  function reminder({ group, at: opensAt }, { from, to, date }, now = Date.now()) {
    const minutes = Math.ceil((opensAt - now) / 60_000);
    if (minutes > 10 || minutes < -30) return null;
    const trip = from && to ? `${from} to ${to}, ${showDate(date)}` : showDate(date);
    if (minutes <= 0) return { title: 'Tatkal is open', message: `${group} classes opened at ${showTime(opensAt)}.\n${trip}` };
    return {
      title: `Tatkal opens in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`,
      message: `${group} classes open at ${showTime(opensAt)}. Sign in to IRCTC now.\n${trip}`,
    };
  }

  // ---- Saved data ----
  const text = (value) => String(value ?? '').trim().replace(/\s+/g, ' ');
  const digits = (value) => text(value).replace(/\D/g, '');
  const known = (list, value) => (find(list, value) ? value : '');

  function cleanPassenger(saved) {
    const nationality = saved.nationality === 'FO' ? 'FO' : 'IN';
    const idNumber = text(saved.idNumber).replace(/\s/g, '');
    return {
      name: text(saved.name),
      age: digits(saved.age),
      gender: known(GENDERS, saved.gender),
      berth: known(BERTHS, saved.berth),
      food: saved.food === true ? 'V' : known(FOODS, saved.food), // version 1 saved "veg food" as yes or no
      nationality,
      idType: known(ID_CARDS, saved.idType) || 'Aadhaar',
      idNumber: nationality === 'IN' ? idNumber.slice(-4) : '', // IRCTC asks for the last 4, and foreigners for more
    };
  }

  /** Saved data in its full shape, whatever an older version stored. */
  function clean(saved) {
    const { journey = {}, passengers = [], contact = {}, payment = {}, settings = {} } = saved ?? {};
    return {
      journey: {
        from: text(journey.from),
        to: text(journey.to),
        date: /^\d{4}-\d{2}-\d{2}$/.test(journey.date) ? journey.date : '',
        class: known(CLASSES, journey.class),
        quota: known(QUOTAS, journey.quota) || 'TQ',
        trainNumber: digits(journey.trainNumber),
      },
      passengers: passengers.map(cleanPassenger),
      contact: {
        mobile: digits(contact.mobile).slice(-10),
        autoUpgrade: contact.autoUpgrade === true,
        optOutInsurance: contact.optOutInsurance !== false,
      },
      payment: { method: known(PAYMENTS, payment.method), upiId: text(payment.upiId) },
      settings: {
        username: text(settings.username),
        autoFillLogin: settings.autoFillLogin !== false,
        highlightButtons: settings.highlightButtons !== false,
        reminders: settings.reminders !== false,
        enableSounds: settings.enableSounds === true,
      },
    };
  }

  /** What still has to be put right, as { field, message }, in the order of the form. */
  function problems({ journey, passengers, contact, payment }, now = Date.now()) {
    const found = [];
    const add = (field, message) => found.push({ field, message });

    if (!stationCode(journey.from)) add('journey.from', 'Pick a station, or type its code, like NDLS.');
    if (!stationCode(journey.to)) add('journey.to', 'Pick a station, or type its code, like MMCT.');
    else if (stationCode(journey.to) === stationCode(journey.from)) add('journey.to', 'From and To are the same station.');

    if (!journey.date) add('journey.date', 'Choose the day you travel.');
    else if (journey.date < today(now)) add('journey.date', 'This day has passed.');

    if (isTatkal(journey.quota)) {
      if (!journey.class) add('journey.class', 'Choose a class. It decides when Tatkal opens.');
      else if (find(CLASSES, journey.class).tatkal === false) add('journey.class', 'Tatkal does not cover AC First Class.');
    }
    if (journey.trainNumber && journey.trainNumber.length !== 5) add('journey.trainNumber', 'Train numbers have 5 digits.');

    const limit = maxPassengers(journey.quota);
    if (!passengers.length) add('passengers', 'Add at least one passenger.');
    if (passengers.length > limit) add('passengers', `One ticket in this quota holds ${limit} passengers.`);
    passengers.forEach((passenger, i) => {
      if (!passenger.name) add(`passengers.${i}.name`, 'Enter the name as on the ID.');
      else if (/[^A-Za-z ]/.test(passenger.name)) add(`passengers.${i}.name`, 'IRCTC accepts only letters and spaces.');
      if (!(passenger.age >= 1 && passenger.age <= 125)) add(`passengers.${i}.age`, 'Enter an age from 1 to 125.');
      if (!passenger.gender) add(`passengers.${i}.gender`, 'Choose a gender.');
      if (passenger.berth && journey.class && !berthsFor(journey.class).includes(passenger.berth)) {
        const place = passenger.berth === 'WS' ? 'window seats' : `${find(BERTHS, passenger.berth).name.toLowerCase()} berth`;
        add(`passengers.${i}.berth`, `${journey.class} has no ${place}. Choose another place.`);
      }
    });

    if (contact.mobile && !/^[6-9]\d{9}$/.test(contact.mobile)) add('contact.mobile', 'Enter 10 digits, starting with 6, 7, 8 or 9.');
    if (payment.method === 'upi' && payment.upiId && !/^[\w.-]+@[A-Za-z0-9]+$/.test(payment.upiId)) {
      add('payment.upiId', 'A UPI ID looks like name@bank.');
    }
    return found;
  }

  return {
    CLASSES, QUOTAS, GENDERS, BERTHS, FOODS, ID_CARDS, PAYMENTS,
    find, isTatkal, maxPassengers, berthsFor, stationCode, stationName,
    today, addDays, showDate, showTime, openings, nextOpenings, countdown, clock, reminder, clean, problems,
  };
})();
