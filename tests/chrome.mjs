// Starts a throwaway Chrome with the extension loaded, for the tests in this folder.
//
// It has its own empty profile, so your own Chrome is never touched, and it cannot reach the internet:
// every request to irctc.co.in is answered from the files in tests/fixtures.
// Needs Node 22 or newer and Chrome. No packages to install.

import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME || 'google-chrome';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @param {object} options
 * @param {string} options.extension  folder with manifest.json
 * @param {(url: URL, request: object) => {status?: number, type?: string, body: string|Buffer} | null} options.serve
 *        answers a request; null means "not found"
 * @param {string} [options.timezone]  the computer's time zone, e.g. 'America/New_York'
 */
export async function launch({ extension, serve, timezone = 'Asia/Kolkata' }) {
  const profile = await mkdtemp(path.join(tmpdir(), 'tatkal-test-'));
  await mkdir(path.join(profile, 'Default'));
  await writeFile(
    path.join(profile, 'Default', 'Preferences'),
    JSON.stringify({ extensions: { ui: { developer_mode: true } } }),
  );

  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--remote-debugging-pipe',
      '--enable-unsafe-extension-debugging',
      `--user-data-dir=${profile}`,
      '--host-resolver-rules=MAP * ~NOTFOUND',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-sync',
      '--disable-default-apps',
      '--screen-info={1600x1200}',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], env: { ...process.env, TZ: timezone } },
  );
  const [, , , toChrome, fromChrome] = chrome.stdio;

  // ---- DevTools protocol over the pipe: JSON messages separated by a zero byte ----
  const waiting = new Map();
  const listeners = new Set();
  let nextId = 0;
  let rest = Buffer.alloc(0);

  fromChrome.on('data', (chunk) => {
    rest = Buffer.concat([rest, chunk]);
    let end;
    while ((end = rest.indexOf(0)) !== -1) {
      const message = JSON.parse(rest.subarray(0, end).toString());
      rest = rest.subarray(end + 1);
      if (message.id) {
        const call = waiting.get(message.id);
        waiting.delete(message.id);
        if (message.error) call?.reject(new Error(`${call.method}: ${message.error.message}`));
        else call?.resolve(message.result);
      } else {
        for (const listener of listeners) listener(message);
      }
    }
  });

  const cdp = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => {
        waiting.delete(id);
        reject(new Error(`${method} took longer than 30 seconds`));
      }, 30_000);
      const settle = (done) => (value) => {
        clearTimeout(timer);
        done(value);
      };
      waiting.set(id, { method, resolve: settle(resolve), reject: settle(reject) });
      toChrome.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });

  // ---- Every request is answered here, never by the network ----
  const requests = [];
  listeners.add(({ method, params }) => {
    if (method !== 'Fetch.requestPaused') return;
    const url = new URL(params.request.url);
    const answer = serve(url, params.request);
    requests.push({ url: url.href, method: params.request.method, body: params.request.postData, found: Boolean(answer) });
    cdp('Fetch.fulfillRequest', {
      requestId: params.requestId,
      responseCode: answer ? (answer.status ?? 200) : 404,
      responseHeaders: [
        { name: 'Content-Type', value: answer?.type ?? 'text/html; charset=utf-8' },
        { name: 'Access-Control-Allow-Origin', value: '*' },
      ],
      body: Buffer.from(answer?.body ?? '').toString('base64'),
    }).catch(() => {}); // the page was closed before its answer was ready
  });
  await cdp('Fetch.enable', { patterns: [{ urlPattern: 'http*://*' }] });

  const { id: extensionId } = await cdp('Extensions.loadUnpacked', { path: extension });

  // ---- Pages ----
  const attach = async (targetId) => {
    const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
    const log = [];
    listeners.add((message) => {
      if (message.sessionId !== sessionId) return;
      if (message.method === 'Runtime.consoleAPICalled') {
        log.push(`${message.params.type}: ${message.params.args.map((a) => a.value ?? a.description).join(' ')}`);
      }
      if (message.method === 'Runtime.exceptionThrown') {
        const { exceptionDetails: e } = message.params;
        log.push(`exception: ${e.exception?.description ?? e.text}`);
      }
    });
    await cdp('Runtime.enable', {}, sessionId);

    const page = {
      targetId,
      sessionId,
      log,
      cdp: (method, params) => cdp(method, params, sessionId),
      /** Runs a function in the page and returns what it returns. */
      async run(fn, ...args) {
        const { result, exceptionDetails } = await cdp(
          'Runtime.evaluate',
          { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true, userGesture: true },
          sessionId,
        );
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      },
      /** Waits until the function returns something truthy (an element counts). It may be an async function. */
      async until(fn, ...args) {
        const giveUp = Date.now() + 10_000;
        for (;;) {
          if (await page.run(`async (...args) => Boolean(await (${fn})(...args))`, ...args)) return;
          if (Date.now() > giveUp) throw new Error(`Timed out waiting for: ${fn}`);
          await sleep(50);
        }
      },
      async screenshot(file, clip) {
        const { data } = await cdp('Page.captureScreenshot', { format: 'png', ...(clip && { clip }) }, sessionId);
        await writeFile(file, Buffer.from(data, 'base64'));
      },
      close: () => cdp('Target.closeTarget', { targetId }),
    };
    return page;
  };

  const browser = {
    cdp,
    extensionId,
    requests,
    attach,
    async open(url, { width = 1280, height = 900, scale = 1, init } = {}) {
      // A window of its own, because Chrome slows down the timers of pages that are behind another tab.
      const { targetId } = await cdp('Target.createTarget', { url: 'about:blank', newWindow: true });
      const page = await attach(targetId);
      await page.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
      await page.cdp('Page.enable');
      if (init) await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(${init})()` });
      await page.cdp('Page.navigate', { url });
      await page.until((href) => location.href !== 'about:blank' && document.readyState === 'complete', url);
      return page;
    },
    /** The extension's background worker (Chrome stops it when idle, so look it up each time). */
    async worker() {
      for (let tries = 0; tries < 100; tries++) {
        const { targetInfos } = await cdp('Target.getTargets');
        const target = targetInfos.find((t) => t.type === 'service_worker' && t.url.includes(extensionId));
        if (target) return attach(target.targetId);
        await sleep(50);
      }
      throw new Error('The background worker did not start');
    },
    async close() {
      const stopped = new Promise((resolve) => chrome.once('exit', resolve));
      cdp('Browser.close').catch(() => {});
      await Promise.race([stopped, sleep(5000).then(() => chrome.kill())]);
      await stopped;
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
  return browser;
}
