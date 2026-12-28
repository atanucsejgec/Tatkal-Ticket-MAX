import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { SITES, inDays, saved, start } from './irctc.mjs';

let irctc;
before(async () => { irctc = await start(); });
after(() => irctc.close());

for (const [site, name] of SITES) describe(name, { concurrency: 5 }, () => {
  const newSite = site === 'eticket';
  const notes = (result) => Object.fromEntries(result.rows.filter((row) => row.note).map((row) => [row.label, row.note]));

  test(`fills stations, date, class and quota`, async () => {
    const page = await irctc.open(site, 'train-search');
    const result = await irctc.fill(page, saved());
    const { from, to, date, quota, ...form } = await irctc.form(page);
    assert.deepEqual({ from, to, date, quota }, {
      from: 'NEW DELHI - NDLS (NEW DELHI)', to: 'MUMBAI CENTRAL - MMCT (MUMBAI)', date: inDays(1), quota: 'TQ',
    });
    if (!newSite) assert.equal(form.class, '3A');
    assert.deepEqual(notes(result), {});
    await page.close();
  });

  test(`never presses Search`, async () => {
    const page = await irctc.open(site, 'train-search');
    const result = await irctc.fill(page, saved());
    assert.deepEqual(await irctc.pressed(page), []);
    assert.match(result.next, /Search Trains/);
    await page.close();
  });

  test(`finds a day in a later month`, async () => {
    const page = await irctc.open(site, 'train-search');
    await irctc.fill(page, saved({ journey: { quota: 'GN', date: inDays(45) } }));
    const { date, quota } = await irctc.form(page);
    assert.deepEqual({ date, quota }, { date: inDays(45), quota: 'GN' });
    await page.close();
  });

  test(`says when Tatkal opens if IRCTC does not offer it yet`, async () => {
    const page = await irctc.open(site, 'train-search');
    const result = await irctc.fill(page, saved({ journey: { date: inDays(12) } }));
    const { date, quota } = await irctc.form(page);
    assert.deepEqual({ date, quota }, { date: inDays(12), quota: 'GN' });
    assert.deepEqual(Object.keys(notes(result)), ['Quota']);
    assert.match(notes(result).Quota, /opens .* at 10:00/);
    await page.close();
  });

  test(`changes the quota first when it blocks the day`, async () => {
    const page = await irctc.open(site, 'train-search?quota=TQ');
    await irctc.fill(page, saved({ journey: { quota: 'GN', date: inDays(30) } }));
    const { date, quota } = await irctc.form(page);
    assert.deepEqual({ date, quota }, { date: inDays(30), quota: 'GN' });
    await page.close();
  });

  test(`says which day IRCTC does not sell`, async () => {
    const page = await irctc.open(site, 'train-search');
    const result = await irctc.fill(page, saved({ journey: { quota: 'GN', date: inDays(75) } }));
    assert.equal((await irctc.form(page)).date, inDays(0));
    assert.deepEqual(Object.keys(notes(result)), ['Date']);
    await page.close();
  });

  test(`says which station IRCTC does not know`, async () => {
    const page = await irctc.open(site, 'train-search');
    const result = await irctc.fill(page, saved({ journey: { to: 'NOWHERE - XYZ' } }));
    const { from, to, quota } = await irctc.form(page);
    assert.deepEqual({ from, to, quota }, { from: 'NEW DELHI - NDLS (NEW DELHI)', to: '', quota: 'TQ' });
    assert.deepEqual(Object.keys(notes(result)), ['To']);
    await page.close();
  });

  test(`finds a station that was saved by name only`, async () => {
    const page = await irctc.open(site, 'train-search');
    await irctc.fill(page, saved({ journey: { from: 'Howrah Jn' } }));
    assert.equal((await irctc.form(page)).from, 'HOWRAH JN - HWH (KOLKATA)');
    await page.close();
  });

  test(`finds a station whose short name only looks like a code`, async () => {
    const page = await irctc.open(site, 'train-search');
    const result = await irctc.fill(page, saved({ journey: { to: 'Surat' } }));
    assert.equal((await irctc.form(page)).to, 'SURAT - ST (SURAT)');
    assert.deepEqual(notes(result), {});
    await page.close();
  });

  test(`fills the rest when IRCTC has changed one part of the page`, async () => {
    const page = await irctc.open(site, `train-search?gone=${encodeURIComponent('#destination, #home-to-station')}`);
    const result = await irctc.fill(page, saved());
    const form = await irctc.form(page);
    assert.deepEqual([form.from, form.date, form.quota], ['NEW DELHI - NDLS (NEW DELHI)', inDays(1), 'TQ']);
    assert.match(result.rows.find((row) => row.label === 'To').note, /yourself/);
    await page.close();
  });

  test(`works in Hindi`, async () => {
    const page = await irctc.open(site, 'train-search?lang=hi');
    const result = await irctc.fill(page, saved({ journey: { date: inDays(2) } }));
    const { date, quota } = await irctc.form(page);
    assert.deepEqual({ date, quota }, { date: inDays(2), quota: 'TQ' });
    assert.deepEqual(notes(result), {});
    await page.close();
  });
});
