// What the two stand-in sites share. Hand-written for the tests: it copies how IRCTC's pages behave, not their code.
'use strict';

const options = new URLSearchParams(location.search);
const hindi = options.get('lang') === 'hi';

// What the site itself believes was entered. A value that only shows on the screen never gets here.
const form = window.form = { from: '', to: '', date: '', class: '', quota: 'GN', passengers: [], mobile: '', autoUpgrade: false, insurance: true, payment: '' };
// Every button of the site that was pressed.
const pressed = window.pressed = [];

const STATIONS = [
  { name: 'MUMBAI CENTRAL', code: 'BCT', city: 'MUMBAI' }, // the old code of the same station comes first
  { name: 'MUMBAI CENTRAL', code: 'MMCT', city: 'MUMBAI' },
  { name: 'NEW DELHI', code: 'NDLS', city: 'NEW DELHI' },
  { name: 'OLD DELHI', code: 'DLI', city: 'NEW DELHI' },
  { name: 'HOWRAH JN', code: 'HWH', city: 'KOLKATA' },
  { name: 'SURAT', code: 'ST', city: 'SURAT' },
];
const findStations = (query) => {
  const text = query.trim().toUpperCase();
  return STATIONS.filter((s) => s.code === text || (text.length > 2 && s.name.includes(text)));
};
const stationText = (s) => `${s.name} - ${s.code} (${s.city})`;

const QUOTAS = [
  { code: 'GN', label: hindi ? 'सामान्य' : 'GENERAL' },
  { code: 'LD', label: hindi ? 'महिलाएं ' : 'LADIES' },
  { code: 'TQ', label: hindi ? 'तत्काल' : 'TATKAL ' },
  { code: 'PT', label: hindi ? 'प्रीमियम तत्काल' : 'PREMIUM TATKAL' },
];
const LAST_TATKAL_DAY = 5;
const inDays = (days) => new Date(Date.now() + days * 86400000).toLocaleDateString('en-CA');
/** Tatkal is offered only when the chosen day is near. */
const quotasFor = (date) => QUOTAS.filter((q) => date <= inDays(LAST_TATKAL_DAY) || !['TQ', 'PT'].includes(q.code));
const lastDayFor = (quota) => inDays(['TQ', 'PT'].includes(quota) ? LAST_TATKAL_DAY : 60);

const slashed = (date) => date.split('-').reverse().join('/');
const draw = (html) => { const box = document.createElement('div'); box.innerHTML = html; return box.firstElementChild; };

/** The month calendar both sites use. Days that cannot be chosen are no links. */
function calendar(date, lastDay, choose) {
  const root = draw('<div class="ui-datepicker"></div>');
  let [year, month] = date.split('-').map(Number);
  const render = () => {
    const first = new Date(Date.UTC(year, month - 1, 1));
    const cells = Array.from({ length: 42 }, (_, i) => new Date(Date.UTC(year, month - 1, 1 - first.getUTCDay() + i)));
    root.innerHTML = `
      <div class="ui-datepicker-header">
        <a class="ui-datepicker-prev">‹</a><a class="ui-datepicker-next">›</a>
        <div class="ui-datepicker-title"><span class="ui-datepicker-month">${first.toLocaleString(hindi ? 'hi' : 'en', { month: 'long', timeZone: 'UTC' })}</span><span class="ui-datepicker-year">${year}</span></div>
      </div>
      <table><tr>${cells.map((day) => {
        const iso = day.toISOString().slice(0, 10);
        const other = day.getUTCMonth() !== month - 1 ? 'ui-datepicker-other-month' : '';
        const open = iso >= inDays(0) && iso <= lastDay;
        return `<td class="${other}">${open ? `<a class="ui-state-default" data-day="${iso}">${day.getUTCDate()}</a>` : `<span class="ui-state-default ui-state-disabled">${day.getUTCDate()}</span>`}</td>`;
      }).join('')}</tr></table>`;
  };
  root.addEventListener('click', (event) => {
    event.stopPropagation();
    const step = event.target.matches('.ui-datepicker-next') ? 1 : event.target.matches('.ui-datepicker-prev') ? -1 : 0;
    if (step) {
      month += step;
      if (month < 1 || month > 12) { year += step; month -= 12 * step; }
      setTimeout(render, 20);
    }
    if (event.target.dataset.day) choose(event.target.dataset.day);
  });
  render();
  return root;
}

const TRAINS = [
  { number: '12904', name: 'GOLDENTEMPLE ML', classes: ['SL', '3A', '2A'] },
  { number: '12952', name: 'MMCT TEJAS RAJ', classes: ['3A', '2A', '1A'] },
];
