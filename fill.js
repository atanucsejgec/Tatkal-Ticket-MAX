'use strict';

/*
 * Fills IRCTC's own pages, on both of its sites: the classic one (/nget) and the new one (/eticket).
 *
 * It types into fields and picks from IRCTC's own lists and calendar.
 * It never touches the password or the CAPTCHA, and never presses Sign in, Search, Book, Continue or Pay.
 */
globalThis.IrctcPage = (() => {
  const { QUOTAS, GENDERS, BERTHS, FOODS, PAYMENTS, find, stationCode, today, showDate, showTime, openings, isTatkal } = globalThis.Tatkal;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const textOf = (element) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const sameText = (a, b) => a.trim().toUpperCase() === b.trim().toUpperCase();

  /** Gives the page time to draw something. Returns it, or something falsy when the time is up. */
  async function waitFor(look, ms = 2000) {
    const giveUp = Date.now() + ms;
    for (;;) {
      const found = look();
      if (found || Date.now() > giveUp) return found;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }

  function type(input, value) {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /**
   * Fills one part and reports it. `action` returns a note when the user should look at something.
   * If IRCTC has changed that part of its page, only that part is left to the user.
   */
  async function step(report, label, value, action) {
    let note;
    try {
      note = await action();
    } catch (error) {
      console.warn('Tatkal Assistant:', label, error);
      note = 'IRCTC has changed this part of the page. Fill it yourself.';
    }
    report(label, value, note ?? '');
  }

  /** The same for a part that can only be filled when something is saved for it. */
  const savedStep = (report, label, value, action) => (
    step(report, label, value, value ? action : () => 'Not saved in the extension. Enter it here.')
  );

  const NOTHING_SAVED = 'Save your trip first: click the Tatkal Assistant icon in the Chrome toolbar.';

  // ---- The search form ----

  const QUOTA_LABELS = {
    GN: ['GENERAL', 'सामान्य'],
    LD: ['LADIES', 'महिला', 'महिलाएं'],
    SS: ['LOWER BERTH/SR.CITIZEN', 'निचली शायिका/वरिष्ठ नागरिक'],
    TQ: ['TATKAL', 'तत्काल'],
    PT: ['PREMIUM TATKAL', 'प्रीमियम तत्काल'],
  };

  const classicSearch = {
    station: (side) => $(side === 'from' ? '#origin' : '#destination').value,
    searchStation(side, query) {
      const input = $(side === 'from' ? '#origin' : '#destination');
      input.focus(); // the list opens only under the field that has the cursor
      type(input, query);
    },
    stations: () => $$('.ui-autocomplete-items [role=option]').map((option) => {
      const [, name = '', code = ''] = textOf(option).match(/^(.+?) - ([A-Z]+)\b/) ?? []; // "NEW DELHI - NDLS (NEW DELHI)"
      return { option, name, code };
    }),
    date: () => $('#jDate').value,
    openCalendar: () => $('#jDate').click(),
    quota: () => textOf($('#journeyQuota .ui-dropdown-label')),
    openQuotas: () => $('#journeyQuota .ui-dropdown').click(),
    quotas: () => $$('#journeyQuota [role=option]'),
  };

  const newSearch = {
    station: (side) => textOf($(`#home-${side}-station .select-placeholder`)),
    async searchStation(side, query) {
      $(`#home-${side}-station`).click();
      const input = await waitFor(() => $('.station-search-input'));
      if (input) type(input, query);
    },
    stations: () => $$('.custom-dropdown-panel .custom-option').map((option) => ({
      option, name: textOf($('.option-name', option)), code: textOf($('.option-code', option)),
    })),
    date: () => textOf($('#home-travel-date .select-placeholder')),
    openCalendar: () => $('#home-travel-date').click(),
    quota: () => textOf($('.tour-preference-fields [role=combobox] .select-placeholder')),
    openQuotas: () => $('.tour-preference-fields [role=combobox]').click(),
    quotas: () => $$('.custom-dropdown-panel-quota .custom-option'),
  };

  const closeLists = () => document.body.click();

  async function pickStation(site, side, saved) {
    const code = stationCode(saved);
    await site.searchStation(side, code || saved);
    const listed = (fits) => site.stations().find((s) => s.code && fits(s));
    // A short name like "Surat" looks like a code, so the name counts too.
    const station = await waitFor(() => listed((s) => s.code === code) ?? listed((s) => sameText(s.name, saved)));
    station?.option.click();
    if (station && await waitFor(() => stationCode(site.station(side)) === station.code)) return '';
    closeLists();
    return `IRCTC does not list ${code || `“${saved}”`}. Pick the station from its list.`;
  }

  /** The date the form shows, as 'YYYY-MM-DD'. */
  const shownDate = (site) => site.date().match(/(\d\d)\/(\d\d)\/(\d{4})/)?.slice(1).reverse().join('-') ?? '';

  /** Both sites use the same calendar. Typed dates are ignored there, so this clicks through the months. */
  async function pickDate(site, date) {
    if (shownDate(site) === date) return true;
    const monthOf = (day) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
    let months = monthOf(date) - monthOf(shownDate(site) || today());

    site.openCalendar();
    await waitFor(() => $('.ui-datepicker-title'));
    const title = () => textOf($('.ui-datepicker-title'));
    for (; months !== 0; months -= Math.sign(months)) {
      const before = title();
      $(months > 0 ? '.ui-datepicker-next' : '.ui-datepicker-prev')?.click();
      if (!await waitFor(() => title() !== before, 1000)) break;
    }
    const day = $$('.ui-datepicker td:not(.ui-datepicker-other-month) a.ui-state-default')
      .find((link) => textOf(link) === String(Number(date.slice(8))));
    if (months === 0) day?.click();
    if (await waitFor(() => shownDate(site) === date, day ? 2000 : 0)) return true;
    closeLists();
    return false;
  }

  /** Opens a drawn list and presses the option that fits. */
  async function pickOption({ shown, open, options, fits }) {
    if (fits(shown())) return true;
    open();
    const option = await waitFor(() => options().find((o) => fits(textOf(o))), 1000);
    option?.click();
    if (option && await waitFor(() => fits(shown()), 1000)) return true;
    closeLists();
    return false;
  }

  const pickQuota = (site, quota) => pickOption({
    shown: site.quota,
    open: site.openQuotas,
    options: site.quotas,
    fits: (label) => QUOTA_LABELS[quota].some((name) => sameText(name, label)),
  });

  const pickClass = (code) => pickOption({
    shown: () => textOf($('#journeyClass .ui-dropdown-label')),
    open: () => $('#journeyClass .ui-dropdown').click(),
    options: () => $$('#journeyClass [role=option]'),
    fits: (label) => label.includes(`(${code})`), // the code is in the label in every language
  });

  function quotaNote(journey) {
    const [opening] = openings(journey);
    if (!isTatkal(journey.quota) || !opening || opening.at < Date.now()) return 'IRCTC does not offer this quota here.';
    return `Tatkal for this day opens ${showDate(today(opening.at))} at ${showTime(opening.at)}.`;
  }

  async function fillSearch({ journey }, report) {
    if (!journey.from && !journey.to) return { next: NOTHING_SAVED };
    const classic = Boolean($('#origin, #destination, #jDate'));
    const site = classic ? classicSearch : newSearch;

    await savedStep(report, 'From', journey.from, () => pickStation(site, 'from', journey.from));
    await savedStep(report, 'To', journey.to, () => pickStation(site, 'to', journey.to));

    // Date and quota limit each other: Tatkal is offered only for near days, and then hides the later ones.
    // So the date goes first, and once more after the quota.
    if (journey.date) await pickDate(site, journey.date).catch(() => {});
    await step(report, 'Quota', find(QUOTAS, journey.quota).name, async () => (
      await pickQuota(site, journey.quota) ? '' : quotaNote(journey)
    ));
    await savedStep(report, 'Date', journey.date && showDate(journey.date), async () => (
      await pickDate(site, journey.date) ? '' : 'IRCTC does not offer this day.'
    ));

    if (classic) {
      await savedStep(report, 'Class', journey.class, async () => (
        await pickClass(journey.class) ? '' : 'IRCTC does not offer this class here.'
      ));
    }
    return {
      next: classic ? 'Check the trip, then press Search Trains.' : `Press Search Trains, then pick ${journey.class || 'your class'} in the list.`,
      target: $('app-jp-input button[type=submit]'),
    };
  }

  // ---- The train list ----

  function findTrain({ journey }, report) {
    const pick = `Pick ${journey.class || 'the class'} on your train, then book it.`;
    if (!journey.trainNumber) return { next: pick };
    const train = document.getElementById(`T_${journey.trainNumber}`)?.closest('app-train-avl-enq');
    if (!train) {
      report('Train', journey.trainNumber, 'It is not in this list. It may not run on this day, or not from this station.');
      return { next: 'Pick another train, or search again.' };
    }
    const name = textOf($('.train-name, .train-heading strong', train)).replace(/\s*\(\d+\)$/, '');
    report('Train', `${journey.trainNumber} ${name}`, '');
    return { next: pick, target: $('.train-card', train) ?? train.parentElement }; // the train itself has no box to mark
  }

  // ---- The passenger page ----

  // The classic site gives every choice a code. The new one only has words, in English or in Hindi.
  const CARD_CODES = { Aadhaar: 'UNIQUE_ICARD', PAN: 'PANCARD', Passport: 'PASSPORT', VoterID: 'VOTER_ICARD', DrivingLicense: 'DRIVING_LICENSE' };
  const WORDS = {
    passengerGender: { M: ['Male', 'पुरूष'], F: ['Female', 'महिला'], T: ['Transgender', 'ट्रांसजेंडर'] },
    passengerBerthChoice: {
      LB: ['Lower', 'निचला'], MB: ['Middle', 'मध्यम'], UB: ['Upper', 'अपर'], SL: ['Side Lower', 'साइड लोअर'], SU: ['Side Upper', 'साइड अपर'],
      WS: ['Window Side', 'खिड़की पक्ष'],
    },
    passengerFoodChoice: {
      V: ['Veg', 'शाकाहारी'], N: ['Non Veg', 'मांसाहारी'], J: ['Jain Meal', 'जैन भोजन'],
      F: ['Veg (Diabetic)', 'शाकाहारी (मधुमेह)'], G: ['Non Veg (Diabetic)', 'मांसाहारी (मधुमेह)'],
    },
    passengerCardType: {
      Aadhaar: ['AADHAAR ID / VIRTUAL ID', 'आधार आईडी / वर्चुअल आईडी'], PAN: ['PAN CARD', 'पैन कार्ड'],
      Passport: ['PASSPORT / TRAVEL DOCUMENT', 'पासपोर्ट / यात्रा दस्तावेज'], VoterID: ['VOTER ID-CARD', 'मतदाता पहचान पत्र'],
      DrivingLicense: ['DRIVING LICENSE', 'ड्राइविंग लाइसेंस'],
    },
  };

  const NO_ROOM = 'IRCTC has no room for more passengers on this ticket.';
  const FINISH_FORM = 'Finish the open form, then fill again.';

  const complaintsIn = (root, selector) => {
    const texts = $$(selector, root).map(textOf).filter(Boolean);
    return texts.length ? [`IRCTC says: ${[...new Set(texts)].join('. ').replace(/\.?$/, '.')}`] : [];
  };

  function write(input, value) {
    type(input, value);
    input.dispatchEvent(new Event('blur')); // now IRCTC shows its own message if something is wrong
  }

  /** One row of the classic site. */
  const rowForm = (row) => ({
    field: (name) => $(`[formcontrolname=${name}]`, row),
    write(name, value) {
      const field = this.field(name);
      write(field.matches('input') ? field : $('input', field), value);
    },
    async choose(name, code) {
      const select = this.field(name);
      const value = name === 'passengerCardType' ? CARD_CODES[code] : code;
      if (![...select.options].some((option) => option.value === value)) return false;
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
    complaints: () => complaintsIn(row, 'app-control-messages'),
  });

  /** The "Add Passenger" form of the new site. */
  const dialogForm = (dialog) => ({
    field: (name) => $(`#bdo-${name}, [formcontrolname=${name}]`, dialog),
    write: (name, value) => write($(`#bdo-${name}`, dialog), value),
    async choose(name, code) {
      const fits = (label) => WORDS[name][code].some((word) => sameText(word, label));
      const list = $(`p-dropdown[formcontrolname=${name}]`, dialog);
      if (list) {
        return pickOption({
          shown: () => textOf($('.ui-dropdown-label', list)),
          open: () => $('.ui-dropdown', list).click(),
          options: () => $$('[role=option]', list),
          fits,
        });
      }
      const chip = $$(`input[formcontrolname=${name}]`, dialog).find((input) => fits(textOf(input.closest('label'))));
      chip?.click();
      return Boolean(chip);
    },
    complaints: () => complaintsIn(dialog, '.app-field-error, .ap-validation-messages'),
  });

  /** Enters one person. Returns what the user should look at. */
  async function enter(form, person) {
    const notes = [];
    const choose = async (field, list, code) => {
      if (!await form.choose(field, code)) notes.push(`IRCTC does not offer “${find(list, code).name}” here.`);
    };
    form.write('passengerName', person.name);
    if (person.age) form.write('passengerAge', person.age);
    else notes.push('Enter the age.');
    if (person.gender) await choose('passengerGender', GENDERS, person.gender);
    else notes.push('Choose the gender.');
    if (person.berth) await choose('passengerBerthChoice', BERTHS, person.berth);
    if (person.food && form.field('passengerFoodChoice')) await choose('passengerFoodChoice', FOODS, person.food);
    if (person.idNumber && form.field('passengerCardType') && await form.choose('passengerCardType', person.idType)) {
      form.write('passengerCardNumber', person.idNumber);
    }
    if (person.age && person.age < 12) notes.push('IRCTC books a berth for this child. Change that there if they share one.');
    return notes;
  }

  /** `twins` is how many people before this one have the same name. */
  async function addOnClassicSite(person, twins) {
    const nameIn = (row) => $('[formcontrolname=passengerName] input', row)?.value; // undefined while IRCTC still draws the row
    const ownRow = () => {
      const rows = $$('app-passenger');
      return rows.filter((row) => sameText(nameIn(row) ?? '', person.name))[twins] ?? rows.find((row) => nameIn(row) === '');
    };
    if (!ownRow()) $$('.prenext').find((link) => /add passenger|यात्री/i.test(textOf(link))).click();
    const row = await waitFor(ownRow, 1000);
    if (!row) return NO_ROOM;

    const form = rowForm(row);
    const notes = await enter(form, person);
    if (person.nationality === 'FO') {
      await form.choose('passengerNationality', '');
      notes.push('Choose the nationality and enter the passport yourself.');
    }
    return [...notes, ...form.complaints()].join(' ');
  }

  const openForm = () => $('.add-passenger-dialog');

  async function addOnNewSite(person, twins) {
    if (openForm() && $('#bdo-passengerName', openForm()).value) return `Not added yet. ${FINISH_FORM}`;

    // The site draws a card as soon as a name is typed, so a card only counts when no form is open.
    const nameOn = (card) => $('.passenger-name', card).lastChild.textContent;
    const card = $$('.passenger-card').filter((c) => sameText(nameOn(c), person.name))[twins];
    if (card) {
      const age = textOf($('.detail-item', card)).replace(/\D/g, '');
      return age === person.age ? '' : `Already added with age ${age}. Correct it there.`;
    }

    if (!openForm()) $('.pf-add-passenger .pf-btn--primary').click();
    const dialog = await waitFor(openForm, 1000);
    if (!dialog) return NO_ROOM;
    const form = dialogForm(dialog);
    const notes = await enter(form, person);
    if (person.nationality === 'FO') {
      return [...notes, 'Choose the nationality and enter the passport, then press Add Passenger.'].join(' ');
    }

    $('.ap-add-btn', dialog).click();
    await waitFor(() => !openForm() || form.complaints().length);
    if (openForm()) notes.push(...form.complaints(), 'Correct it there, then press Add Passenger.');
    return notes.join(' ');
  }

  async function fillPeople(passengers, report) {
    const add = $('.pf-add-passenger') ? addOnNewSite : addOnClassicSite;
    // Foreigners last: only the user can finish their form.
    const people = [...passengers].sort((a, b) => (a.nationality === 'FO') - (b.nationality === 'FO'));
    for (const [index, person] of people.entries()) {
      const twins = people.slice(0, index).filter((other) => sameText(other.name, person.name)).length;
      const details = [person.age, find(GENDERS, person.gender)?.name, person.berth && find(BERTHS, person.berth).name];
      const label = person.name || `Passenger ${passengers.indexOf(person) + 1}`;
      await step(report, label, details.filter(Boolean).join(', '), () => (
        person.name ? add(person, twins) : 'No name is saved. Enter this passenger yourself.'
      ));
    }
  }

  /** Insurance is only ever switched off. Switching it on means accepting terms, and that is the user's to do. */
  async function refuseInsurance() {
    const field = '[formcontrolname=travelInsuranceOpted]';
    await waitFor(() => $(field), 1000); // the new site draws it a moment after the first passenger
    const stillOn = () => $$(`${field}[value=false] [role=radio][aria-checked=false], ${field} [role=checkbox][aria-checked=true]`);
    for (const box of stillOn()) box.click();
    return await waitFor(() => !stillOn().length, 500) ? '' : 'IRCTC kept it on. Switch it off yourself.';
  }

  async function fillPreferences({ autoUpgrade, optOutInsurance }, report) {
    if (!autoUpgrade && !optOutInsurance) return;
    const fold = $('.op-toggle[aria-expanded=false]'); // the new site folds these away
    fold?.click();
    if (fold) await waitFor(() => $('#bookingPreferencesBody'));
    if (autoUpgrade) {
      const box = $('#autoUpgradation, #autoUpgradationSelected');
      await step(report, 'Auto-upgrade', box ? 'Yes' : 'Not offered on this train', () => { if (box && !box.checked) box.click(); });
    }
    if (optOutInsurance) await step(report, 'Insurance', 'No', refuseInsurance);
    fold?.click();
  }

  function choosePayment(method) {
    const isUpi = (label) => /UPI|यूपीआई/i.test(label) && !/card|कार्ड/i.test(label);
    const isCard = (label) => /card|कार्ड/i.test(label); // one choice for cards, net banking and wallets
    const option = $$('[formcontrolname=paymentType]').find((o) => (method === 'upi' ? isUpi : isCard)(textOf(o.closest('label'))));
    if (!option) return 'IRCTC does not offer this here. Choose another way to pay.';
    ($('[role=radio]', option) ?? option).click();
    return '';
  }

  async function fillPassengers({ passengers, contact, payment }, report) {
    if (!passengers.length) return { next: NOTHING_SAVED };
    await fillPeople(passengers, report);
    if (openForm()) return { next: FINISH_FORM, target: $('.ap-add-btn') };

    // IRCTC already has the number of the account.
    if (contact.mobile) await step(report, 'Mobile', contact.mobile, () => write($('#mobileNumber, #additionalMobileNumber'), contact.mobile));
    await fillPreferences(contact, report);
    if (payment.method) await step(report, 'Payment', find(PAYMENTS, payment.method).name, () => choosePayment(payment.method));
    // The new site has this button twice, for wide and for narrow windows. One of them is hidden.
    const target = $$('.review-actions .button-primary, .bs-summary-action .button-primary, app-passenger-input button.btnDefault[type=submit]')
      .find((button) => button.checkVisibility());
    return { next: `Check every name and age, then press ${$('.pf-add-passenger') ? 'Calculate Fare' : 'Continue'}.`, target };
  }

  // ---- All pages ----

  /** Which of IRCTC's pages is open. The order matters: the train list has a search form of its own. */
  function page() {
    if ($('app-train-list')) return 'trains';
    if ($('app-passenger-input')) return 'passengers';
    if ($('app-payment')) return 'payment';
    if ($('app-jp-input')) return 'search';
    return '';
  }

  const FILLERS = {
    search: fillSearch,
    trains: findTrain,
    passengers: fillPassengers,
    payment: () => ({ next: 'Your turn: check the fare and pay.' }),
    '': () => ({ next: "Open IRCTC's search page or passenger page, then fill again." }),
  };

  /**
   * Fills the page that is open. Calls report(label, value, note) for each part.
   * Returns { next, target }: what the user does next, and the part of the page they need for it.
   */
  const fill = async (data, report) => FILLERS[page()](data, report);

  /** Types the user name into an empty login form, once each time the form opens. */
  const greeted = new WeakSet();
  function fillUserName(name) {
    const field = $('app-login input[formcontrolname=userid]');
    if (!name || !field?.offsetParent || greeted.has(field)) return;
    greeted.add(field);
    if (!field.value) type(field, name);
  }

  return { page, fill, fillUserName };
})();
