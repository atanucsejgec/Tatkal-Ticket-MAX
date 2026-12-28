// The extension's own button and panel on IRCTC's pages.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { SITES, inDays, saved, start } from './irctc.mjs';

const marked = (page) => page.run(() => [...document.querySelectorAll('.tatkal-mark')].map((e) => (e.querySelector('[id^=T_]')?.id ?? e.textContent.trim())));
const openLogin = (page) => page.run(() => document.querySelector('.loginText, .btn-login').click());
const login = (page) => page.run(() => ['userid', 'password'].map((name) => document.querySelector(`app-login [formcontrolname=${name}]`).value));
const shown = (page, selector) => page.run((s) => {
  const part = document.querySelector('#tatkal-assistant').shadowRoot.querySelector(s);
  return part?.checkVisibility() ? part.textContent : null;
}, selector);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Whether the marked button can be seen and pressed: it is on the screen, and nothing lies over its middle. */
const canPressNext = (page) => page.run(() => {
  const button = document.querySelector('.tatkal-mark');
  const { x, y, width, height } = button.getBoundingClientRect();
  return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
});

// Every group has a Chrome of its own.
describe('on the page', { concurrency: 3 }, () => {
  for (const [site, name] of SITES) describe(name, { concurrency: 1 }, () => {
    let irctc;
    before(async () => { irctc = await start(); });
    after(() => irctc.close());

    describe('with a trip from the popup', { concurrency: 4 }, () => {
      test('leaves open what was not saved, and fills the rest', async () => {
        const page = await irctc.open(site, 'train-search');
        const { rows } = await irctc.fill(page, saved({ journey: { to: '', date: '' } }));
        assert.deepEqual(rows.filter((row) => row.note).map((row) => row.label), ['To', 'Date']);
        assert.equal((await irctc.form(page)).from, 'NEW DELHI - NDLS (NEW DELHI)');
        await page.close();
      });

      test('asks for a gender that was not saved', async () => {
        const page = await irctc.open(site, 'booking/psgninput');
        const { rows } = await irctc.fill(page, saved({ passengers: [{ name: 'Asha Verma', age: '34' }] }));
        assert.match(rows[0].note, /gender/i);
        await page.close();
      });

      test('marks the button to press next, unless that is switched off', async () => {
        const page = await irctc.open(site, 'train-search');
        await irctc.fill(page, saved());
        assert.equal(await shown(page, '.title'), 'Filled');
        assert.deepEqual(await marked(page), ['Search Trains']);
        await irctc.fill(page, saved({ settings: { highlightButtons: false } }));
        assert.deepEqual(await marked(page), []);
        await page.close();
      });

      test('has its button in the spot that is free on the real pages', async () => {
        const page = await irctc.open(site, 'train-search');
        const box = await page.run(() => {
          document.body.style.height = '5000px';
          window.scrollTo(0, 2000);
          const { top, right, width, height } = document.querySelector('#tatkal-assistant').shadowRoot.querySelector('.launch').getBoundingClientRect();
          return { top: top / innerHeight, right: document.documentElement.clientWidth - right, width, height };
        });
        // Measured on both sites, in three window sizes: this much covers no field and no button.
        assert.deepEqual([box.right, Math.round(box.top * 100)], [0, 35]);
        assert.ok(box.width <= 96 && box.height <= 104, `${box.width} x ${box.height}`);
        await page.close();
      });

      for (const side of ['left', 'right']) test(`does not cover the button to press next on the ${side}`, async () => {
        const page = await irctc.open(site, 'train-search');
        await page.run((s) => { document.querySelector('app-jp-input button[type=submit]').style.cssText = `position: fixed; ${s}: 60px; top: 40%`; }, side);
        await irctc.fill(page, saved());
        assert.equal(await canPressNext(page), true);
        await page.close();
      });

      test('brings the button to press next into view once everybody is entered', async () => {
        const page = await irctc.open(site, 'booking/psgninput');
        await page.run(() => { document.querySelector('app-passenger-input').lastElementChild.style.marginTop = '3000px'; });
        const { rows } = await irctc.fill(page, saved());
        assert.deepEqual(rows.filter((row) => row.note), []);
        await page.until(() => document.querySelector('.tatkal-mark').getBoundingClientRect().bottom <= innerHeight);
        assert.equal(await canPressNext(page), true);
        await page.close();
      });

      test('keeps the trip in view together with that button', async () => {
        const page = await irctc.open(site, 'train-search');
        await page.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); // scrolls at once
        await page.run(() => { // like the classic site on a small laptop: the button is just below the window
          document.body.style.cssText = 'padding: 300px 0 2000px';
          const button = document.querySelector('app-jp-input button[type=submit]');
          button.style.marginTop = `${innerHeight - button.getBoundingClientRect().top}px`;
        });
        await irctc.fill(page, saved());
        assert.equal(await canPressNext(page), true);
        assert.ok(await page.run((from) => document.querySelector(from).getBoundingClientRect().top > 0, site === 'nget' ? '#origin' : '#home-from-station'));
        await page.close();
      });

      for (const width of [1280, 900]) test(`marks the button after the passengers in a window ${width} pixels wide`, async () => {
        const page = await irctc.open(site, 'booking/psgninput', { width });
        await irctc.fill(page, saved());
        assert.deepEqual(await marked(page), [site === 'nget' ? 'Continue' : 'Calculate Fare']);
        assert.equal(await canPressNext(page), true); // the new site has one button for wide windows and one for narrow ones
        await page.close();
      });

      test('stays with the passengers while there is something to check', async () => {
        const page = await irctc.open(site, 'booking/psgninput');
        await page.run(() => { document.querySelector('app-passenger-input').lastElementChild.style.marginTop = '3000px'; });
        await irctc.fill(page, saved({ passengers: [{ name: 'Asha Verma', age: '34' }] })); // no gender
        await wait(600);
        assert.equal(await page.run(() => window.scrollY), 0);
        await page.close();
      });

      test('lists first what the user has to check', async () => {
        const page = await irctc.open(site, 'booking/psgninput');
        const { rows } = await irctc.fill(page, saved({ passengers: [{ name: 'Asha Verma', age: '34', gender: 'F' }, { name: 'Rohan Verma', age: '37' }] }));
        assert.deepEqual(rows.slice(0, 2).map((row) => [row.label, Boolean(row.note)]), [['Rohan Verma', true], ['Asha Verma', false]]);
        await page.close();
      });

      test('closes the panel when IRCTC shows the next page', async () => {
        const page = await irctc.open(site, 'train-search');
        await irctc.fill(page, saved());
        await wait(700);
        assert.notEqual(await shown(page, '.panel'), null);
        await page.run(() => document.querySelector('app-jp-input').replaceWith(document.createElement('app-train-list'))); // no new page is loaded
        await page.until(() => !document.querySelector('#tatkal-assistant').shadowRoot.querySelector('.panel'));
        await page.close();
      });

      test('finds the saved train in the list and books nothing', async () => {
        const page = await irctc.open(site, 'booking/train-list');
        const { rows, next } = await irctc.fill(page, saved({ journey: { trainNumber: '12952' } }));
        assert.equal(await shown(page, '.title'), 'Found your train');
        assert.deepEqual(rows, [{ label: 'Train', value: '12952 MMCT TEJAS RAJ', note: '' }]);
        assert.match(next, /3A/);
        assert.deepEqual(await marked(page), ['T_12952']);
        assert.deepEqual(await irctc.pressed(page), []);
        await page.close();
      });

      test('draws its mark around the whole train', async () => {
        const page = await irctc.open(site, 'booking/train-list');
        await irctc.fill(page, saved({ journey: { trainNumber: '12952' } }));
        const { display, outside } = await page.run(() => {
          const mark = document.querySelector('.tatkal-mark');
          const { left, top, right, bottom } = mark.getBoundingClientRect();
          const isOutside = (box) => box.left < left || box.top < top || box.right > right || box.bottom > bottom;
          const parts = [...document.querySelector('#T_12952').closest('app-train-avl-enq').querySelectorAll('*')];
          return { display: getComputedStyle(mark).display, outside: parts.filter((part) => isOutside(part.getBoundingClientRect())).map((part) => part.outerHTML.slice(0, 60)) };
        });
        assert.notEqual(display, 'inline'); // such an outline leaves out the blocks inside
        assert.deepEqual(outside, []);
        await page.close();
      });

      test('says when the saved train is not in the list', async () => {
        const page = await irctc.open(site, 'booking/train-list');
        const { rows } = await irctc.fill(page, saved({ journey: { trainNumber: '22222' } }));
        assert.match(rows[0].note, /not in this list/);
        await page.close();
      });

      test('has no button where there is nothing to fill, and says where to go', async () => {
        const page = await irctc.open(site, 'contact-us');
        await wait(700);
        assert.equal(await shown(page, '.launch'), null);
        assert.match((await irctc.fill(page, saved())).next, /search page/i);
        await page.close();
      });
    });

    // One at a time: these change what is saved.
    test('the button fills the saved trip', async () => {
      await irctc.save(saved());
      const page = await irctc.open(site, 'train-search');
      await irctc.press(page, '.launch');
      await irctc.result(page);
      assert.equal((await irctc.form(page)).to, 'MUMBAI CENTRAL - MMCT (MUMBAI)');
      await page.close();
    });

    test('Ctrl+Shift+F does the same', async () => {
      await irctc.save(saved());
      const page = await irctc.open(site, 'booking/psgninput');
      await page.run(() => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', key: 'F', ctrlKey: true, shiftKey: true, bubbles: true })));
      await irctc.result(page);
      assert.equal((await irctc.form(page)).passengers.length, 3);
      await page.close();
    });

    test('says so when no trip is saved', async () => {
      await irctc.save(null);
      const page = await irctc.open(site, 'train-search');
      await irctc.press(page, '.launch');
      const { rows, next } = await irctc.result(page);
      assert.deepEqual(rows, []);
      assert.match(next, /save your trip/i);
      await page.close();
    });

    test('fills again with the trip as it is saved by then', async () => {
      await irctc.save(saved({ journey: { to: '' } }));
      const page = await irctc.open(site, 'train-search');
      await irctc.press(page, '.launch');
      await irctc.result(page);
      await irctc.save(saved());
      await wait(200);
      await irctc.press(page, '.again');
      const { rows } = await irctc.result(page);
      assert.deepEqual(rows.filter((row) => row.note), []);
      assert.equal((await irctc.form(page)).to, 'MUMBAI CENTRAL - MMCT (MUMBAI)');
      assert.equal(await shown(page, '.again'), null); // nothing is left to do again
      await page.close();
    });

    test('types the user name at the login, once, and nothing else', async () => {
      await irctc.save(saved({ settings: { username: 'asha1990' } }));
      const page = await irctc.open(site, 'train-search');
      await openLogin(page);
      await page.until(() => document.querySelector('app-login [formcontrolname=userid]').value);
      assert.deepEqual(await login(page), ['asha1990', '']);
      assert.deepEqual(await irctc.pressed(page), []);

      await page.run(() => { document.querySelector('app-login [formcontrolname=userid]').value = ''; }); // the user wants another name
      await wait(1200);
      assert.deepEqual(await login(page), ['', '']);
      await page.close();
    });

    test('leaves the login alone when that is switched off', async () => {
      await irctc.save(saved({ settings: { username: 'asha1990', autoFillLogin: false } }));
      const page = await irctc.open(site, 'train-search');
      await openLogin(page);
      await wait(1200);
      assert.deepEqual(await login(page), ['', '']);
      await page.close();
    });

    test('copies the UPI ID on the payment page, and leaves paying to the user', async () => {
      await irctc.save(saved({ payment: { method: 'upi', upiId: 'asha@bank' } }));
      const page = await irctc.open(site, 'payment/bkgPaymentOptions');
      await irctc.press(page, '.launch');
      assert.match((await irctc.result(page)).next, /pay/i);
      const allow = (...permissions) => irctc.chrome.cdp('Browser.grantPermissions', { origin: 'https://www.irctc.co.in', permissions });
      const copied = (text) => page.until((t) => document.querySelector('#tatkal-assistant').shadowRoot.querySelector('.copy').textContent === t, text);

      await allow('clipboardReadWrite'); // reading only: every permission that is not named is refused
      await irctc.press(page, '.copy');
      await copied('Could not copy asha@bank');

      await allow('clipboardReadWrite', 'clipboardSanitizedWrite');
      await irctc.press(page, '.copy');
      await copied('Copied asha@bank');
      assert.equal(await page.run(() => navigator.clipboard.readText()), 'asha@bank');
      await page.close();
    });
  });

  describe('either site', { concurrency: 1 }, () => {
    let irctc;
    before(async () => { irctc = await start(); });
    after(() => irctc.close());

    test('counts down to the opening of the saved trip', async () => {
      const page = await irctc.open('nget', 'train-search');
      await irctc.save(saved({ journey: { date: inDays(3) } })); // opens the day after tomorrow
      await page.until(() => /^Opens in (\d\d:\d\d:\d\d|\d days)$/.test(document.querySelector('#tatkal-assistant').shadowRoot.querySelector('.countdown').textContent));
      await irctc.save(saved({ journey: { date: inDays(0) } })); // opened yesterday
      await page.until(() => document.querySelector('#tatkal-assistant').shadowRoot.querySelector('.countdown').textContent === 'Tatkal is open');
      await irctc.save(saved({ journey: { quota: 'GN' } }));
      await page.until(() => document.querySelector('#tatkal-assistant').shadowRoot.querySelector('.countdown').textContent === '');
      await page.close();
    });

    test('shows saved text as text, never as HTML', async () => {
      const page = await irctc.open('nget', 'booking/psgninput');
      const evil = '<img src=x onerror="window.hacked = true">';
      const { rows } = await irctc.fill(page, saved({ passengers: [{ name: evil, age: '34', gender: 'F' }] }));
      assert.equal(rows[0].label, evil);
      assert.equal(await page.run(() => window.hacked), undefined);
      await page.close();
    });

    test('sends nothing anywhere', async () => {
      const page = await irctc.open('nget', 'booking/psgninput');
      const before = irctc.chrome.requests.length;
      const { rows } = await irctc.fill(page, saved());
      await wait(500);
      assert.equal(rows[0].label, 'Asha Verma');
      const sent = irctc.chrome.requests.slice(before).map((request) => request.url);
      assert.deepEqual(sent.filter((url) => !url.endsWith('/favicon.ico')), []); // Chrome asks for that itself
      await page.close();
    });

    test('closes the panel with its button and with Escape', async () => {
      const page = await irctc.open('nget', 'train-search');
      await irctc.fill(page, saved());
      await irctc.press(page, '.close');
      assert.equal(await shown(page, '.panel'), null);
      await irctc.fill(page, saved());
      await page.run(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
      assert.equal(await shown(page, '.panel'), null);
      await page.close();
    });

    // Last, because it restarts the extension.
    test('asks for a refresh when the extension was updated while the page was open', async () => {
      const page = await irctc.open('nget', 'train-search');
      await irctc.worker.run(() => { setTimeout(() => chrome.runtime.reload(), 50); });
      await wait(1500);
      await irctc.press(page, '.launch');
      assert.match((await irctc.result(page)).next, /refresh/i);
      await page.close();
    });
  });
});
