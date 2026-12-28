'use strict';

/* The popup: the trip is entered here once, and saved while it is typed. */
(() => {
  const {
    CLASSES, QUOTAS, FOODS, ID_CARDS, PAYMENTS,
    find, maxPassengers, berthsFor, stationCode, stationName, today, addDays, showDate, clock, clean, problems,
  } = globalThis.Tatkal;
  const { STATIONS, completeStation } = globalThis.TatkalStations;

  // The trip as it is typed. clean() tidies a copy of it for saving. `visited` holds the fields whose problems
  // may be shown: those the user has left, not those still ahead.
  let trip;
  let chosen = 0; // the passenger whose fields are shown
  let kept = {}; // saved trips by name
  let view = 'trip';
  let tab; // the page in front

  const $ = (selector, from = document) => from.querySelector(selector);
  const $$ = (selector, from = document) => [...from.querySelectorAll(selector)];
  const element = (tag, className, ...content) => {
    const node = document.createElement(tag);
    node.className = className;
    node.append(...content); // strings become text, never HTML
    return node;
  };

  // ---- The trip ----

  const PASSENGER_FIELDS = ['name', 'age', 'gender', 'berth'].map((key) => `passenger.${key}`);
  const isBlank = ({ name, age, gender }) => !name.trim() && !age && !gender;
  const newPassenger = () => ({ ...clean({ passengers: [{}] }).passengers[0], visited: new Set() });

  /** Makes saved data ready for typing. There is always a passenger to type into. */
  function prepare(saved) {
    const passengers = saved.passengers.map((passenger) => ({ ...passenger, visited: new Set(PASSENGER_FIELDS) }));
    const { from, to, date } = saved.journey;
    return {
      ...saved,
      passengers: passengers.length ? passengers : [newPassenger()],
      visited: new Set([
        ...(from || to || date || saved.journey.class ? fieldsOf('trip') : []),
        ...fieldsOf('contact'), // these may stay empty, so any problem is a wrong value
      ]),
    };
  }

  /** What is saved, and filled into IRCTC. */
  function tidy() {
    const data = clean(trip);
    return { ...data, passengers: data.passengers.filter((passenger) => !isBlank(passenger)) };
  }

  const saveTrip = () => chrome.storage.local.set({ irctcData: tidy() });

  // ---- Fields ----
  // A field is named after its value: "journey.from", or "passenger.name" for the passenger who is chosen.

  const inputs = (name) => $$(`[name="${name}"]`);
  const fieldsOf = (section) => $$(`#${section} [data-problem]`).map(({ dataset }) => dataset.problem);
  const ownerOf = (name) => (name.startsWith('passenger.') ? trip.passengers[chosen] : trip);
  const valuesOf = (part) => (part === 'passenger' ? trip.passengers[chosen] : trip[part]);
  const visit = (names) => { for (const name of names) ownerOf(name).visited.add(name); };

  function put(name, value) {
    for (const input of inputs(name)) {
      if (input.type === 'checkbox') input.checked = value;
      else if (input.type === 'radio') input.checked = input.value === value;
      else if (input.value !== value) input.value = value;
    }
  }

  /** Radio buttons for a list, each inside the label that is pressed. */
  function choices(name, list, content) {
    return list.map((item) => {
      const radio = element('input', '');
      Object.assign(radio, { type: 'radio', name, value: item.code });
      const label = element('label', '', radio, ...content(item));
      label.title = item.name;
      return label;
    });
  }
  const options = (list) => list.map(({ code, name }) => new Option(name, code));

  // ---- Showing it ----

  function show() {
    for (const part of ['journey', 'passenger', 'contact', 'payment', 'settings']) {
      for (const [key, value] of Object.entries(valuesOf(part))) put(`${part}.${key}`, value);
    }
    const found = problems(clean(trip));
    showMenu(found);
    showTrip();
    showPassengers(found);
    showProblems(found);
    $('#upi').hidden = trip.payment.method !== 'upi';
    $('#about').textContent = {
      passengers: `One ticket holds ${maxPassengers(trip.journey.quota)}`,
      saved: '',
    }[view] ?? 'Saved as you type';
  }

  /** What the menu says about each part. */
  function statuses(found) {
    const { journey: { from, to, date, class: travelClass }, contact, payment, passengers } = trip;
    const count = (...parts) => new Set(found
      .map(({ field }) => field.split('.').slice(0, 2).join('.')) // so a passenger counts once
      .filter((field) => parts.includes(field.split('.')[0]))).size;
    const status = (left) => (left ? `${left} to do` : 'Ready');
    return {
      trip: from || to || date || travelClass ? status(count('journey')) : 'To fill in',
      passengers: passengers.every(isBlank) ? 'To fill in' : status(count('passengers')),
      contact: contact.mobile || payment.method ? status(count('contact', 'payment')) : 'Optional',
      saved: Object.keys(kept).length || '',
      settings: '',
    };
  }

  function showMenu(found) {
    for (const [name, status] of Object.entries(statuses(found))) $(`nav [data-view=${name}] span`).textContent = status;
  }

  function board(node, { journey }, corner, below) {
    const place = (station, empty) => {
      const name = stationName(station);
      const row = element('span', name ? 'place' : 'place empty', name || empty);
      const longestWord = Math.max(...name.split(/[\s-]/).map((word) => word.length));
      if (longestWord > 11) row.style.fontSize = `${Math.floor(200 / longestWord)}px`;
      return row;
    };
    node.replaceChildren(
      element('span', 'corner', element('span', '', corner), ' ', element('span', '', journey.class)), ' ',
      place(journey.from, 'From'), ' ', place(journey.to, 'To'), ' ', element('span', 'day', below),
    );
    return node;
  }

  function showTrip() {
    const { from, to, date, class: code, quota, trainNumber } = trip.journey;
    const day = date ? `${showDate(date)}, ${find(QUOTAS, quota).name}` : from || to ? 'Choose the day' : 'Your trip appears here';
    board($('#board'), trip, trainNumber, day);
    $('#class-name').textContent = code && `: ${find(CLASSES, code).name}`;
    showClock();
  }

  function showClock() {
    const { title, times } = clock(clean(trip).journey);
    $('#clock').classList.toggle('two', times.length > 1);
    $('#clock').replaceChildren(
      element('span', 'title', title), ' ',
      ...times.map(({ label, time }) => element('span', 'opening', label.replace(', ', '\n'), ' ', element('strong', '', time))),
    );
  }

  /** First names, or full names where two people share one. */
  function shortNames() {
    const words = trip.passengers.map(({ name }) => name.trim().split(/\s+/));
    const same = (first) => words.filter(([other]) => other.toLowerCase() === first.toLowerCase()).length > 1;
    return words.map(([first, ...rest], i) => {
      if (!first) return `Passenger ${i + 1}`;
      return same(first) ? [first, ...rest].join(' ') : first;
    });
  }

  function showPassengers(found) {
    const { passengers, journey } = trip;
    const names = shortNames();
    const head = (i) => element('i', 'head', passengers[i].name.trim() ? names[i][0].toUpperCase() : String(i + 1));

    $$('#people button:not(#add)').forEach((button) => button.remove());
    $('#add').before(...passengers.map((passenger, i) => {
      const button = element('button', '', head(i), ' ', element('span', '', names[i]));
      Object.assign(button, { type: 'button', title: passenger.name, onclick: () => choose(i) });
      if (i === chosen) button.setAttribute('aria-current', 'true');
      if (found.some(({ field }) => field.startsWith(`passengers.${i}.`)) && !isBlank(passenger)) {
        button.classList.add('unfinished');
        button.setAttribute('aria-description', 'Not finished');
      }
      return button;
    }));
    $('#add').hidden = passengers.length >= maxPassengers(journey.quota);

    // The places of the coach, and who has asked for which.
    const places = berthsFor(journey.class);
    const placeOf = ({ berth }) => (places.includes(berth) ? berth : '');
    $('#wish').textContent = `Place for ${names[chosen]}`;
    $('.coach').hidden = places.includes('WS');
    for (const label of $$('[data-berth]')) {
      const { berth } = label.dataset;
      label.hidden = berth !== '' && !places.includes(berth);
      const figures = passengers.flatMap((passenger, i) => {
        if (placeOf(passenger) !== berth) return [];
        const figure = element('span', i === chosen ? 'figure me' : 'figure', head(i), element('span', 'name', names[i]));
        figure.title = passenger.name;
        return [figure];
      });
      const seats = () => Array.from({ length: Math.max(maxPassengers(journey.quota), figures.length) }, (_, i) => element('span', 'pane', figures[i] ?? ''));
      $('.on-it', label).replaceChildren(...(berth === 'WS' ? seats() : figures));
    }
    const wish = passengers[chosen].berth;
    if (wish !== placeOf(passengers[chosen])) put('passenger.berth', null); // a berth this class does not have

    const { nationality } = passengers[chosen];
    $('#show-id').textContent = nationality === 'FO' ? 'Foreign' : 'Indian';
    $('#remove').textContent = `Remove ${names[chosen]}`;
    $('#remove').hidden = passengers.length === 1 && isBlank(passengers[0]);
  }

  function showProblems(found) {
    for (const node of $$('[data-problem]')) {
      const name = node.dataset.problem;
      const field = name.replace(/^passenger\./, `passengers.${chosen}.`);
      const visited = name === 'passengers' || ownerOf(name).visited.has(name);
      const problem = visited ? found.find((one) => one.field === field)?.message : '';
      const headsUp = !problem && visited && unknownStation(name);
      node.textContent = problem || headsUp || '';
      node.classList.toggle('heads-up', Boolean(headsUp));
      for (const input of inputs(name)) input.setAttribute('aria-invalid', String(Boolean(problem)));
    }
  }

  function unknownStation(name) {
    if (name !== 'journey.from' && name !== 'journey.to') return '';
    const code = stationCode(trip.journey[name.split('.')[1]]);
    return code && !STATIONS.some((station) => station.code === code) ? `Not in our list. IRCTC will look for the code ${code}.` : '';
  }

  // ---- Changing it ----

  const main = $('main');

  main.addEventListener('input', ({ target }) => {
    const [part, key] = target.name.split('.');
    if (!key) return; // the name for a saved trip
    const from = $('.figure.me').getBoundingClientRect();
    valuesOf(part)[key] = target.type === 'checkbox' ? target.checked : target.value;
    hideNotice();
    saveTrip();
    show();
    if (target.name === 'passenger.berth') slide($('.figure.me'), from);
  });

  /** Moves a passenger from the old place to the new one. */
  function slide(figure, from) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = figure.getBoundingClientRect();
    figure.animate(
      [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: 'none' }],
      { duration: 180, easing: 'ease-out' },
    );
  }

  // Leaving a field tidies its text and may bring up a message. While the mouse button is down that has to wait:
  // the message would push the button that is being pressed away from under the pointer, and the press would be lost.
  let pressing = false;
  addEventListener('pointerdown', () => { pressing = true; }, true);
  for (const end of ['pointerup', 'pointercancel']) {
    addEventListener(end, () => { pressing = false; setTimeout(show); }, true);
  }
  const showSoon = () => { if (!pressing) show(); };

  main.addEventListener('change', ({ target }) => {
    const [part, key] = target.name.split('.');
    if (!key) return;
    const values = valuesOf(part);
    if (part === 'journey' && (key === 'from' || key === 'to')) values[key] = completeStation(values[key]);
    const data = clean(trip);
    values[key] = (part === 'passenger' ? data.passengers[chosen] : data[part])[key];
    saveTrip();
    showSoon();
  });

  main.addEventListener('focusin', ({ target }) => {
    // Somebody who changes a value that is right is not told that it is wrong until they are done.
    if (target.name?.includes('.') && target.getAttribute('aria-invalid') !== 'true') ownerOf(target.name).visited.delete(target.name);
  });
  main.addEventListener('focusout', ({ target }) => {
    if (!target.name?.includes('.')) return;
    visit([target.name]);
    showSoon();
  });

  function open(name) {
    if (name !== view) visit(fieldsOf(view));
    view = name;
    for (const section of $$('main > section')) section.hidden = section.id !== name;
    for (const button of $$('nav button')) {
      if (button.dataset.view === name) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    $('#title').textContent = $(`nav [data-view=${name}]`).firstChild.data.trim();
    show();
  }
  for (const button of $$('nav button')) button.addEventListener('click', () => { hideNotice(); open(button.dataset.view); });

  /** Opens what still has to be filled in. */
  function openUnfinished() {
    const [part] = problems(clean(trip))[0]?.field.split('.') ?? ['journey'];
    open({ journey: 'trip', passengers: 'passengers' }[part] ?? 'contact');
  }

  $('#swap').addEventListener('click', () => {
    const { journey } = trip;
    [journey.from, journey.to] = [journey.to, journey.from];
    saveTrip();
    show();
  });

  // ---- Passengers ----

  function choose(i) {
    visit(PASSENGER_FIELDS); // of the one before
    chosen = i;
    show();
    $$('#people button')[i].focus();
  }

  $('#add').addEventListener('click', () => {
    visit(PASSENGER_FIELDS);
    chosen = trip.passengers.push(newPassenger()) - 1;
    show();
    $('[name="passenger.name"]').focus();
  });

  $('#remove').addEventListener('click', ({ detail }) => {
    if (detail > 1) return; // the second half of a double-click would take the next passenger too
    const { name } = trip.passengers[chosen];
    withUndo(`${name.trim() || shortNames()[chosen]} was removed.`, () => {
      trip.passengers.splice(chosen, 1);
      if (!trip.passengers.length) trip.passengers.push(newPassenger());
      chosen = Math.min(chosen, trip.passengers.length - 1);
    });
    $('#notice button').focus();
  });

  $('#show-id').addEventListener('click', ({ target }) => {
    const card = $('#id-card');
    card.hidden = !card.hidden;
    target.setAttribute('aria-expanded', String(!card.hidden));
    card.scrollIntoView({ block: 'nearest' });
  });

  // ---- Saved trips ----

  function showKept() {
    const names = Object.keys(kept).sort((a, b) => a.localeCompare(b));
    $('#none-kept').hidden = names.length > 0;
    $('#kept').replaceChildren(...names.map((name) => {
      const data = clean(kept[name]);
      const people = data.passengers.length;
      const action = (className, label, onClick) => {
        const button = element('button', className, label);
        Object.assign(button, { type: 'button', onclick: onClick });
        button.setAttribute('aria-description', name);
        return button;
      };
      return element('li', '',
        board(element('div', 'board'), data, name, `${people} ${people === 1 ? 'passenger' : 'passengers'}`), ' ',
        element('div', 'actions',
          action('quiet', 'Use this trip', () => useTrip(name, data)), ' ',
          action('quiet danger', 'Delete', () => deleteTrip(name))));
    }));
  }

  $('#keep').addEventListener('submit', (event) => {
    event.preventDefault();
    const field = $('[name="keep-as"]');
    const name = field.value.trim().replace(/\s+/g, ' ');
    if (!name) {
      notice('Give the trip a name first.');
      field.focus();
      return;
    }
    withUndo(Object.hasOwn(kept, name) ? `“${name}” was replaced.` : `“${name}” is saved.`, () => {
      kept = { ...kept, [name]: tidy() };
    });
    field.value = '';
  });

  function useTrip(name, data) {
    withUndo(`“${name}” is your trip now.`, () => {
      const username = data.settings.username || trip.settings.username; // the other settings are not part of a trip
      trip = prepare({ ...data, settings: { ...trip.settings, username } });
      chosen = 0;
    });
    openUnfinished();
  }

  function deleteTrip(name) {
    withUndo(`“${name}” was deleted.`, () => {
      kept = Object.fromEntries(Object.entries(kept).filter(([other]) => other !== name));
    });
    $('#notice button').focus();
  }

  // ---- Messages ----

  function notice(text, undo) {
    const [message, button] = $('#notice').children;
    message.textContent = text;
    button.hidden = !undo;
    button.onclick = undo;
    $('#notice').hidden = false;
  }
  const hideNotice = () => { $('#notice').hidden = true; };

  /** Does something, says so, and offers the way back. */
  function withUndo(text, action) {
    const before = { trip: structuredClone(trip), kept, chosen };
    const store = () => {
      chrome.storage.local.set({ irctcData: tidy(), profiles: kept });
      showKept();
      show();
    };
    action();
    store();
    notice(text, () => {
      ({ trip, kept, chosen } = before);
      store();
      hideNotice();
    });
  }

  $('#try').addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'TEST_NOTIFICATION' });
    notice('A reminder is on its way.');
  });

  // ---- The main button ----

  $('#go').addEventListener('click', async () => {
    const say = (text) => { $('#say').textContent = text; };
    if (!tab) {
      await chrome.runtime.sendMessage({ action: 'OPEN_IRCTC' });
      window.close();
      return;
    }
    const data = tidy();
    const { trip: tripStatus, passengers } = statuses([]);
    if (tripStatus === 'To fill in' && passengers === 'To fill in') {
      say('Enter your trip first. Then one press fills it in.');
      open('trip');
      return;
    }
    try {
      await chrome.tabs.sendMessage(tab.id, { action: 'AUTO_FILL', data });
      window.close();
    } catch { // the page was open before the extension was installed or updated
      say('Refresh the IRCTC page once, then try again.');
    }
  });

  // ---- Start ----

  async function start() {
    const tomorrow = addDays(today(), 1);
    $('#days').append(...choices(
      'journey.date',
      Array.from({ length: 5 }, (_, i) => addDays(tomorrow, i)).map((date) => ({ code: date, name: showDate(date) })),
      ({ name }) => { const [weekday, day, month] = name.split(' '); return [weekday, ' ', element('b', '', day), ' ', month]; },
    ));
    $('#classes').append(...choices('journey.class', CLASSES, ({ code }) => [code]));
    $('#payments').append(...choices('payment.method', PAYMENTS, ({ name }) => [name]));
    $('[type=date]').min = today();
    $('[name="journey.quota"]').append(...options(QUOTAS));
    $('[name="passenger.food"]').append(...options(FOODS));
    $('[name="passenger.idType"]').append(...options(ID_CARDS));
    $('#stations').append(...STATIONS.map(({ text, also }) => {
      const option = element('option', '');
      option.value = text;
      if (also) option.label = also;
      return option;
    }));

    const { irctcData, profiles } = await chrome.storage.local.get(['irctcData', 'profiles']);
    trip = prepare(clean(irctcData));
    kept = profiles ?? {};
    showKept();
    openUnfinished();
    setInterval(showClock, 1000);

    // The address of a page is only visible to the extension when it is IRCTC's.
    const [front] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (front?.url?.startsWith('https://www.irctc.co.in/')) tab = front;
    $('#go').textContent = tab ? 'Fill this page' : 'Open IRCTC';
  }

  start();
})();
