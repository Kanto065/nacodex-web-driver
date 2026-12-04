// node protocol.test.mjs : checks packet layouts against the official driver's code.
import assert from 'node:assert/strict';
import { encodeConfig, parseConfig, encodeKeys, parseKeys, encodeMacros, parseVersion, parseInfo, DEFAULT_KEYS } from './protocol.js';
import { identify, FILTERS } from './models.js';

const ascii = (s, at, len = 64) => { const a = Array(len).fill(0); [...s].forEach((c, i) => (a[at + i] = c.charCodeAt(0))); return a; };

// models
assert.equal(identify('20251225102600-NJ08-3311', 8552).name, 'NJ08 MC');
assert.equal(identify('', 8552).name, 'NJ08 MC');                        // old firmware: no id
assert.equal(identify('20260303100500-HS35-S202', 8789).dpiMin, 800);    // NJ09
assert.equal(identify('20260303100500-HS35-S202', 8789).defaults.dpi[5], 8000);
assert.equal(identify('20260529140800-M11-3311', 8789).dpiMax, 24000);
assert.equal(identify('20251225190900-NJ08-S203', 8536).lighting, true);
assert.equal(identify('20260319162100-349-S203', 8789).lighting, false);
assert.equal(identify('nope', 8789).known, false);
assert.equal(FILTERS.length, 16);
assert.ok(FILTERS.some(f => f.productId === 8726 && f.vendorId === 0xa8a7));

// info + version replies, both layouts
assert.equal(parseInfo(Object.assign(ascii('20251225102600-NJ08-3311', 8), { 0: 82 })), '20251225102600-NJ08-3311');
assert.equal(parseInfo(Object.assign(ascii('NJ08', 8), { 0: 240, 1: 82 })), 'NJ08');
assert.equal(parseVersion(Object.assign(ascii('2.0.8', 58), { 0: 4 })), '2.0.8');
assert.equal(parseVersion(Object.assign(Array(64).fill(0), { 0: 3, 22: 50, 23: 48, 24: 49 })), '2.0.1');

// config: write packet layout, then the reply (same fields one byte left) parses back
const def = identify('', 8552).defaults;
const cfg = { ...def, light_mode: 5, report_rate: 2, dpi_index: 3, dpi_count: 4, dpi: [400, 800, 1600, 42000, 50, 3200],
  scroll_flag: 1, sensor_flag: 1, sleep_light: 0, wakeup_flag: 0, move_light_flag: 1 };
const w = encodeConfig(cfg);
assert.deepEqual(w.slice(0, 13), [240, 15, 174, 10, 47, 1, 1, 1, 0, 5, 3, 4, 4]);
assert.deepEqual(w.slice(19, 21), [42000 & 255, 42000 >> 8]);
assert.equal(w[54], 0x01);
assert.equal(w.length, 64);
const reply = w.slice(1); reply[0] = 14;
assert.deepEqual(parseConfig(reply, def), cfg);
assert.deepEqual(parseConfig([14, ...Array(63).fill(255)], def), def); // blank flash -> model defaults

// keys: 6 slots, then scroll up / down fixed
const keys = [{ type: 16, code1: 1, code2: 6, code3: 0 }, { type: 32, code1: 2, code2: 0, code3: 0 },
  { type: 48, code1: 205, code2: 0, code3: 0 }, { type: 112, code1: 0, code2: 3, code3: 0 },
  { type: 33, code1: 85, code2: 0, code3: 0 }, { type: 32, code1: 0, code2: 0, code3: 0 }];
const k = encodeKeys(keys);
assert.deepEqual(k.slice(0, 12), [240, 9, 165, 34, 44, 0, 0, 0, 16, 1, 6, 0]);
assert.deepEqual(k.slice(28, 40), [32, 0, 0, 0, 33, 56, 1, 0, 33, 56, 255, 0]);
assert.deepEqual(parseKeys([8, ...k.slice(1, 7), ...k.slice(8)]), keys);
assert.deepEqual(encodeKeys(keys.slice(0, 5)).slice(28, 32), [33, 85, 0, 0]); // missing slot -> DPI default
assert.equal(DEFAULT_KEYS.length, 6);

// macros: "Ctrl+C" (modifier as a bitmask) and one empty macro
const pk = encodeMacros([
  { type: 0, repeat: 1, steps: [{ code: 224, down: true, delay: 10 }, { code: 6, down: true, delay: 0 }, { code: 6, down: false, delay: 30 }, { code: 224, down: false, delay: 5 }] },
  { type: 0, repeat: 1, steps: [] },
]);
const data = pk.flatMap(p => p.slice(8, 8 + p[4]));
assert.deepEqual(data.slice(0, 4), [68, 0, 64, 0]);
assert.deepEqual(data.slice(64, 68), [0, 0, 128, 0]);
assert.deepEqual(data.slice(68), [10, 0, 0x41, 1, 2, 0, 0x42, 6, 30, 0, 0x02, 6, 5, 0, 0x81, 1]);
for (const p of pk) assert.equal(p.slice(4, 8 + p[4]).reduce((a, b) => a + b, 0) & 255, p[3]);
assert.deepEqual(pk.map(p => p[5] | (p[6] << 8)), [0, 56]);

console.log('protocol ok');
