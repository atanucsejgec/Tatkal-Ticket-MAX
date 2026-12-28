'use strict';

/* The button and the panel on IRCTC's pages. The filling itself is in fill.js. */
(() => {
  const { clean, openings, countdown, today } = globalThis.Tatkal;
  const { page, fill, fillUserName } = globalThis.IrctcPage;

  // The button says what it does on the page that is open. Pages without an entry have no button.
  const LAUNCH = { search: 'Fill my trip', trains: 'Find my train', passengers: 'Fill passengers', payment: 'Pay' };

  // The look of the popup, in system fonts: a font file of the extension would have to be opened to every website.
  const STYLE = `
    :host { all: initial; --coach: #213b7c; --signal: #f47216; --ink: #18223c; }
    [hidden] { display: none !important; }
    *, ::before { box-sizing: border-box; margin: 0; padding: 0; }
    button { font: inherit; color: inherit; cursor: pointer; }
    button:focus-visible { outline: 2px solid var(--coach); outline-offset: 2px; }
    .launch, .panel { position: fixed; right: 0; z-index: 2147483647; font: 400 14px/1.4 system-ui, sans-serif; }

    /* In this spot, and not larger than this, it covers no field and no button on either site. */
    .launch {
      top: 35vh; width: 96px; max-height: 104px; padding: 10px 6px 10px 9px; display: grid; gap: 4px;
      border: 0; border-left: 5px solid var(--signal); border-radius: 10px 0 0 10px;
      background: var(--coach); color: #fff; text-align: left; box-shadow: 0 2px 10px #18223c55;
    }
    .launch:hover { background: #2c4a94; }
    .launch:focus-visible { outline-color: #fff; outline-offset: -4px; }
    .launch-label { font-size: 13px; font-weight: 700; line-height: 1.25; }
    .countdown { font-size: 12px; line-height: 1.25; font-variant-numeric: tabular-nums; }
    .countdown:empty { display: none; }

    .panel {
      top: 16vh; width: 320px; max-height: 68vh; display: flex; flex-direction: column; overflow: hidden;
      border-radius: 12px 0 0 12px; background: #fff; color: var(--ink); box-shadow: 0 6px 28px #18223c59; animation: arrive 160ms ease-out;
    }
    @keyframes arrive { from { transform: translateX(24px); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } }
    .title { flex: none; padding: 11px 52px 11px 16px; border-bottom: 4px solid #9dbbea; background: var(--coach); color: #fff; font-size: 17px; font-weight: 700; line-height: 1.3; }
    .close { position: absolute; top: 5px; right: 8px; width: 34px; height: 34px; border: 0; border-radius: 6px; background: none; color: #fff; font-size: 24px; line-height: 1; }
    .close:hover { background: #3d5aa3; }
    .close:focus-visible { outline-color: #fff; outline-offset: -2px; }
    .results { display: grid; gap: 7px; padding: 12px 16px; overflow-y: auto; list-style: none; }
    .results:empty { display: none; }
    .results li { position: relative; padding-left: 28px; overflow-wrap: anywhere; }
    .results li::before { content: "✓"; position: absolute; left: 0; width: 20px; height: 20px; border-radius: 50%; background: #dfe7f6; color: var(--coach); font-size: 12px; font-weight: 700; line-height: 20px; text-align: center; }
    .results .check { margin: 0 -8px; padding: 7px 10px 8px 36px; border-radius: 8px; background: #fff0e3; }
    .results .check::before { content: "!"; left: 8px; background: var(--signal); color: var(--ink); font-size: 14px; }
    .label { margin-right: 3px; font-weight: 600; }
    .note { margin-top: 2px; font-size: 13px; line-height: 1.35; }
    .foot { flex: none; display: grid; gap: 10px; justify-items: start; padding: 12px 16px 14px; background: #ffd9bb; }
    .foot:not(:has(:not(:empty))) { display: none; }
    .next { font-weight: 600; }
    .foot button { padding: 7px 14px; border: 1.5px solid var(--coach); border-radius: 8px; background: #fff; color: var(--coach); font-weight: 600; }
    .foot button:hover { background: #e6edf9; }
    .panel.left { right: auto; left: 0; border-radius: 0 12px 12px 0; }
    .panel:not(.left) ~ .launch { visibility: hidden; } /* it is behind the panel */
  `;

  let saved = clean(null);

  const element = (tag, className, ...content) => {
    const node = document.createElement(tag);
    node.className = className;
    node.append(...content); // strings become text, never HTML
    return node;
  };
  const button = (className, label, onClick) => {
    const node = element('button', className, label);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  };

  const host = document.createElement('div');
  host.id = 'tatkal-assistant';
  const root = host.attachShadow({ mode: 'open' }); // keeps IRCTC's styles out and ours in
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(STYLE);
  root.adoptedStyleSheets = [sheet];
  const launchLabel = element('span', 'launch-label');
  const opensIn = element('span', 'countdown');
  const launch = button('launch', '', () => runSaved());
  launch.append(launchLabel, opensIn);
  root.append(launch);
  document.documentElement.append(host);

  // ---- The panel ----

  const closePanel = () => root.querySelector('.panel')?.remove();

  function openPanel() {
    closePanel();
    const title = element('h2', 'title', 'Filling…');
    const results = element('ul', 'results');
    const next = element('p', 'next');
    const foot = element('div', 'foot', next);
    const close = button('close', '×', closePanel);
    close.setAttribute('aria-label', 'Close');
    const panel = element('section', 'panel', title, close, results, foot);
    panel.setAttribute('role', 'status');
    panel.dataset.state = 'filling';
    panel.dataset.page = page();
    root.prepend(panel);

    let checks = 0;
    return {
      hasChecks: () => checks > 0,
      report(label, value, note) {
        if (note) checks++;
        const row = element('li', note ? 'check' : 'done', element('span', 'label', label), ' ', element('span', 'value', value));
        if (note) row.append(element('p', 'note', note));
        results.insertBefore(row, note ? results.querySelector('.done') : null); // what needs a check stands first
      },
      finish(text, ...actions) {
        const done = page() === 'trains' ? 'Found your train' : 'Filled';
        title.textContent = !results.children.length ? 'Tatkal Assistant'
          : !checks ? done
            : `${checks} ${checks === 1 ? 'thing' : 'things'} to check`;
        next.textContent = text;
        foot.append(...actions);
        panel.dataset.state = 'finished';
      },
    };
  }

  // ---- The part of the page that comes next ----

  let next = null;

  function setNext(target, { highlightButtons }) {
    next?.classList.remove('tatkal-mark');
    next = target ?? null;
    if (highlightButtons) next?.classList.add('tatkal-mark');
  }

  /** Scrolls no further than needed, so that the entries above stay in view for the check. */
  function bringIntoView(target) {
    const { top, bottom } = target.getBoundingClientRect();
    if (top >= 0 && bottom <= innerHeight) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.style.scrollMarginBlock = '25vh'; // clear of IRCTC's header and of its notices at the bottom
    target.scrollIntoView({ block: 'nearest', behavior: calm ? 'instant' : 'smooth' });
  }

  /** Moves the panel to the left edge while it would lie over the part that comes next. */
  function placePanel() {
    const panel = root.querySelector('.panel');
    if (!panel || !next?.isConnected) return;
    const { width, top, bottom } = panel.getBoundingClientRect();
    const spot = next.getBoundingClientRect();
    const liesOver = (left, right) => spot.left < right && spot.right > left && spot.top < bottom && spot.bottom > top;
    const page = document.documentElement.clientWidth;
    panel.classList.toggle('left', liesOver(page - width, page) && !liesOver(0, width));
  }

  function copyButton(value) {
    const copy = button('copy', `Copy ${value}`, async () => {
      const done = await navigator.clipboard.writeText(value).then(() => 'Copied', () => 'Could not copy');
      copy.textContent = `${done} ${value}`;
    });
    return copy;
  }

  async function run(data) {
    if (root.querySelector('.panel')?.dataset.state === 'filling') return;
    const { report, finish, hasChecks } = openPanel();
    if (!chrome.runtime?.id) { // this page is older than the extension: it would fill an old trip
      finish('Tatkal Assistant was updated. Refresh this page once.');
      return;
    }
    const { next: advice, target } = await fill(data, report);
    setNext(target, data.settings);
    const actions = [];
    if (hasChecks()) actions.push(button('again', 'Fill again', runSaved));
    if (page() === 'payment' && data.payment.upiId) actions.push(copyButton(data.payment.upiId));
    finish(advice, ...actions);
    if (target && !hasChecks()) bringIntoView(target);
    placePanel();
  }

  /** Fills the trip that is saved. It may still be loading when the page has just opened. */
  async function runSaved() {
    await loaded;
    run(saved);
  }

  // ---- What starts it ----

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.action !== 'AUTO_FILL') return;
    run(clean(message.data));
    reply({ started: true });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closePanel();
    if (event.ctrlKey && event.shiftKey && event.code === 'KeyF') {
      event.preventDefault();
      runSaved();
    }
  });

  // ---- Keeping up with the page and the saved trip ----

  function openingText() {
    const [opening] = openings(saved.journey);
    if (!opening || saved.journey.date < today()) return '';
    return opening.at > Date.now() ? `Opens in ${countdown(opening.at - Date.now())}` : 'Tatkal is open';
  }

  function refresh() {
    const panel = root.querySelector('.panel');
    if (panel?.dataset.state === 'finished' && panel.dataset.page !== page()) panel.remove(); // it is about the page before
    const label = LAUNCH[page()];
    launch.hidden = !label;
    launchLabel.textContent = label ?? '';
    opensIn.textContent = openingText();
    placePanel();
    if (saved.settings.autoFillLogin) fillUserName(saved.settings.username);
  }

  const loaded = chrome.storage.local.get('irctcData').then(({ irctcData }) => { saved = clean(irctcData); refresh(); });
  chrome.storage.onChanged.addListener(({ irctcData }) => { if (irctcData) saved = clean(irctcData.newValue); });
  setInterval(refresh, 500); // IRCTC changes pages without loading a new one
})();
