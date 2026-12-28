// What Chrome is told about the extension.
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const file = (name) => new URL(`../${name}`, import.meta.url);
const manifest = JSON.parse(readFileSync(file('manifest.json'), 'utf8'));

test('asks for nothing but its own storage, the reminders, and IRCTC', () => {
  assert.deepEqual(manifest.permissions, ['storage', 'alarms', 'notifications']);
  assert.deepEqual(manifest.host_permissions, ['https://www.irctc.co.in/*']);
  assert.deepEqual(manifest.content_scripts.flatMap((script) => script.matches), ['https://www.irctc.co.in/*']);
});

test('names only files that exist', () => {
  const [{ js, css }] = manifest.content_scripts;
  for (const name of [...js, ...css, manifest.action.default_popup, manifest.background.service_worker]) assert.ok(existsSync(file(name)), name);
});

test('has an icon in every size, as large as it says', () => {
  assert.deepEqual(Object.keys(manifest.icons), ['16', '32', '48', '128']);
  assert.deepEqual(manifest.action.default_icon, manifest.icons);
  for (const [size, name] of Object.entries(manifest.icons)) {
    const png = readFileSync(file(name));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [Number(size), Number(size)], name); // width and height in the PNG header
  }
});
