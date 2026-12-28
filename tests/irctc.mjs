// Opens the stand-in IRCTC pages in a real Chrome with the extension loaded.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import '../shared.js';
import { launch } from './chrome.mjs';

const { today, addDays, clean } = globalThis.Tatkal;
const fixture = (name) => readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8');
const HTML = { nget: fixture('classic.html'), eticket: fixture('new.html') };
const WIDGETS = fixture('widgets.js');

export const SITES = [['nget', 'classic site'], ['eticket', 'new site']];
export const inDays = (days) => addDays(today(), days);

/** A complete saved trip. Pass only what a test wants different. */
export const saved = ({ journey, contact, payment, settings, passengers } = {}) => clean({
  journey: { from: 'NEW DELHI - NDLS', to: 'MUMBAI CENTRAL - MMCT', date: inDays(1), class: '3A', quota: 'TQ', ...journey },
  passengers: passengers ?? [
    { name: 'Asha Verma', age: '34', gender: 'F', berth: 'LB' },
    { name: 'Rohan Verma', age: '37', gender: 'M', berth: 'UB' },
    { name: 'Meera Verma', age: '62', gender: 'F' },
  ],
  contact: { mobile: '9876543210', ...contact },
  payment,
  settings,
});

export async function start() {
  const chrome = await launch({
    extension: fileURLToPath(new URL('..', import.meta.url)),
    serve(url) {
      if (url.host !== 'www.irctc.co.in') return null;
      if (url.pathname === '/fixtures/widgets.js') return { type: 'text/javascript', body: WIDGETS };
      const site = url.pathname.split('/')[1];
      return HTML[site] ? { type: 'text/html; charset=utf-8', body: HTML[site] } : null;
    },
  });
  const worker = await chrome.worker();
  let opened = 0;

  return {
    chrome,
    worker,
    close: chrome.close,
    /** Opens a page of one of the two sites, e.g. open('nget', 'booking/psgninput?max=2', { width: 900 }). */
    async open(site, path, window) {
      const page = await chrome.open(`https://www.irctc.co.in/${site}/${path}${path.includes('?') ? '&' : '?'}page=${++opened}`, window);
      await page.until(() => document.querySelector('#tatkal-assistant')?.shadowRoot);
      return page;
    },
    /** Saves a trip the way the popup does. */
    save: (data) => worker.run((irctcData) => chrome.storage.local.set({ irctcData }), data),
    /** Presses something of the extension on the page. */
    press: (page, selector) => page.run((s) => document.querySelector('#tatkal-assistant').shadowRoot.querySelector(s).click(), selector),
    /** Waits for the panel to finish, and reads it. */
    async result(page) {
      await page.until(() => document.querySelector('#tatkal-assistant').shadowRoot.querySelector('.panel')?.dataset.state === 'finished');
      return page.run(() => {
        const root = document.querySelector('#tatkal-assistant').shadowRoot;
        const text = (selector, from) => from.querySelector(selector)?.textContent.trim() ?? '';
        return {
          rows: [...root.querySelectorAll('.panel li')].map((row) => ({ label: text('.label', row), value: text('.value', row), note: text('.note', row) })),
          next: text('.next', root),
        };
      });
    },
    /** Fills the page the way the popup does, and waits for the panel to finish. */
    async fill(page, data) {
      await worker.run(async (url, message) => {
        const [tab] = await chrome.tabs.query({ url });
        return chrome.tabs.sendMessage(tab.id, message);
      }, await page.run(() => location.href), { action: 'AUTO_FILL', data });
      return this.result(page);
    },
    form: (page) => page.run(() => window.form),
    pressed: (page) => page.run(() => window.pressed),
  };
}
