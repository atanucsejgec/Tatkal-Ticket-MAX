import test from 'node:test';
import assert from 'node:assert/strict';
import '../shared.js';
import '../stations.js';

const { stationCode } = globalThis.Tatkal;
const { STATIONS, completeStation } = globalThis.TatkalStations;

test('every station has a code of its own, and reads back as that code', () => {
  assert.ok(STATIONS.length > 400);
  assert.equal(new Set(STATIONS.map((s) => s.code)).size, STATIONS.length);
  for (const { code, name, text } of STATIONS) {
    assert.match(name, /^[A-Z][A-Za-z ]+$/, code);
    assert.equal(text, `${name} - ${code}`);
    assert.equal(stationCode(text), code);
  }
});

test('knows a station by its former or everyday name', () => {
  const also = (code) => STATIONS.find((s) => s.code === code).also;
  assert.match(also('PRYJ'), /Allahabad/);
  assert.match(also('DDU'), /Mughalsarai/);
  assert.match(also('MSKT'), /Kathua|Sunil Kumar/);
  assert.equal(also('NDLS'), '');
});

test('completes a code or a name that was typed by itself', () => {
  assert.equal(completeStation('ndls'), 'New Delhi - NDLS');
  assert.equal(completeStation(' new  delhi '), 'New Delhi - NDLS');
  assert.equal(completeStation('Mumbai Central'), 'Mumbai Central - MMCT');
  assert.equal(completeStation('Mughalsarai'), 'Pt DD Upadhyaya - DDU'); // its former name
});

test('leaves everything else as it was typed', () => {
  for (const text of ['', 'Delhi', 'NEW DELHI - NDLS', 'Old Delhi - DLI', 'QQQ', 'Some Halt - SHLT']) assert.equal(completeStation(text), text);
});
