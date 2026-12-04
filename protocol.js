// NACODEX NJ/M-series HID protocol, recovered from the official driver (Electron + WebHID, v2.0.1 and v2.0.8).
// Every packet goes out as output report 0xF0 (first byte) + 63 data bytes on the vendor collection
// (usage page 0xFF01, usage 0x10). Replies arrive as input reports; reply byte 0 echoes the command.
import { WIRED_VIDS } from './models.js';

const lo = v => v & 255, hi = v => (v >> 8) & 255;
const pad = (a, n = 64) => { const o = Array(n).fill(0); a.forEach((v, i) => (o[i] = v)); return o; };

export const KEY_SLOTS = 6; // left, right, middle, back, forward, DPI button

export const DEFAULT_KEYS = [
  { type: 32, code1: 1, code2: 0, code3: 0 },
  { type: 32, code1: 2, code2: 0, code3: 0 },
  { type: 32, code1: 4, code2: 0, code3: 0 },
  { type: 32, code1: 8, code2: 0, code3: 0 },
  { type: 32, code1: 16, code2: 0, code3: 0 },
  { type: 33, code1: 85, code2: 0, code3: 0 },
];

export const CMD = {
  info: [240, 82, 1, 0, 26],          // model id string
  version: [240, 4],                   // firmware 2.0.8 driver
  versionLegacy: [240, 3],             // firmware 2.0.1 driver
  status: [240, 237, 1],               // receiver: is the mouse awake (2) or not
  readConfig: [240, 14, 165, 11, 46, 1, 1, 1, 0, 0],
  readKeys: [240, 8, 165, 11, 44, 0, 0, 0, 0, 0],
  battery: [240, 48, 165, 11, 46, 1, 1, 1, 0, 0],
  macroCommit: [240, 16, 165, 34, 0, 0, 0, 5],
};

const ascii = bytes => String.fromCharCode(...bytes.filter(b => b >= 32 && b < 127));

export function parseInfo(t) {
  if (!t) return '';
  if (t[0] === 82) return t[8] ? ascii(t.slice(8, 32)).trim() : '';
  if (t[0] === 240 && t[1] === 82) return t[8] ? ascii(t.slice(8, 22)).trim() : ''; // older reply layout
  return '';
}

export function parseVersion(t) {
  if (!t) return null;
  if (t[0] === 4) return ascii(Array.from(t.slice(2))).match(/\d+\.\d+\.\d+/g)?.pop() ?? null;
  return [22, 23, 24].map(i => (t[i] >= 48 && t[i] <= 57 ? String.fromCharCode(t[i]) : '0')).join('.');
}

export function parseConfig(t, defaults) {
  const blank = [13, 14, 15].every(i => t[i] === 0) || [13, 14, 15].every(i => t[i] === 255);
  if (t[0] !== 14 || blank) return structuredClone(defaults);
  return {
    light_mode: t[8], report_rate: t[9] - 1, dpi_count: t[10], dpi_index: Math.max(0, t[11] - 1),
    dpi: [0, 1, 2, 3, 4, 5].map(i => t[12 + 2 * i] | (t[13 + 2 * i] << 8)),
    scroll_flag: t[47], lod_value: t[48], sensor_flag: t[49], key_respond: t[50], sleep_light: t[51],
    highspeed_mode: t[52], wakeup_flag: (t[53] >> 4) & 15,
    move_light_flag: t[53] & 15, // the official driver reads >>4 here too; the write packs wake<<4|move
  };
}

// The write layout is the read layout shifted one byte right. Light mode rides at [9] (driver 2.0.8).
export function encodeConfig(c) {
  const t = pad([240, 15, 174, 10, 47, 1, 1, 1, 0, c.light_mode, c.report_rate + 1, c.dpi_count, c.dpi_index + 1]);
  c.dpi.forEach((v, i) => { t[13 + 2 * i] = lo(v); t[14 + 2 * i] = hi(v); });
  Object.assign(t, {
    48: c.scroll_flag, 49: c.lod_value, 50: c.sensor_flag, 51: c.key_respond, 52: c.sleep_light,
    53: c.highspeed_mode, 54: (c.wakeup_flag << 4) | c.move_light_flag,
  });
  return t;
}

export function parseKeys(t) {
  if (!t || t[0] !== 8) return null;
  return DEFAULT_KEYS.map((d, i) => {
    const [type, code1, code2, code3] = t.slice(7 + 4 * i, 11 + 4 * i);
    return type === 0 || type === 255 ? { ...d } : { type, code1, code2, code3 };
  });
}

export function encodeKeys(keys) {
  // slots 6 and 7 stay scroll up / scroll down, as the official driver always writes them
  const t = pad([240, 9, 165, 34, 44, 0, 0, 0, ...Array(24).fill(0), 33, 56, 1, 0, 33, 56, 255, 0]);
  DEFAULT_KEYS.forEach((d, i) => {
    const k = keys[i] || d;
    t[8 + 4 * i] = k.type; t[9 + 4 * i] = k.code1; t[10 + 4 * i] = k.code2; t[11 + 4 * i] = k.code3;
  });
  return t;
}

// Macro: { name, type, repeat, steps: [{ mouse: bool, code, down: bool, delay }] }
// code = HID usage for keys (modifiers 224..231) or a button bit (1 L, 2 R, 4 M, 8 back, 16 forward).
// type: 0 play `repeat` times, 2 loop while held, 3 loop until another button, 4 loop until pressed again.
export const MACRO_BYTES = 2048;
export const macroBytes = macros => 68 + 4 * macros.reduce((a, m) => a + m.steps.length, 0);

export function encodeMacros(macros, slot = 0) {
  const header = Array(64).fill(0), body = [];
  macros.slice(0, 32).forEach((m, i) => {
    if (m.steps.length) {
      header[2 * i] = lo(body.length + 68); header[2 * i + 1] = hi(body.length + 68);
      m.steps.forEach((s, j) => {
        const delay = Math.min(65535, Math.max(1, s.delay || 2));
        const kind = s.mouse ? 3 : s.code >= 224 ? 1 : 2;
        const last = j === m.steps.length - 1 ? 1 : 0;
        body.push(lo(delay), hi(delay), kind | (s.down ? 1 : 0) << 6 | last << 7, kind === 1 ? 1 << (s.code & 15) : s.code);
      });
    } else { header[2 * i] = 64; header[2 * i + 1] = 0; }
  });
  const all = [...header, 0, 0, 128, 0, ...body], packets = [];
  for (let off = 0; off < all.length; off += 56) {
    const chunk = all.slice(off, off + 56), addr = 2048 * slot + off;
    const d = [chunk.length, lo(addr), hi(addr), 0, ...chunk];
    packets.push(pad([240, 13, 0, d.reduce((a, b) => a + b, 0) & 255, ...d]));
  }
  return packets;
}

export const macroKey = (index, m) => ({ type: 112, code1: index, code2: m.type === 0 ? m.repeat || 1 : 1, code3: m.type });

// Reports the mouse sends on its own: DPI button (0xFA), battery (0x30), link status (0xED).
const isPush = d => d[0] === 250 || d[0] === 237 || (d[0] === 240 && d[1] === 237);

export class Mouse {
  constructor(dev) {
    this.dev = dev; this.queue = Promise.resolve(); this.waiters = []; this.onPush = () => {};
    dev.addEventListener('inputreport', e => {
      const d = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
      const w = this.waiters.find(w => w.match(d) && (!isPush(d) || w.push));
      if (w) { this.waiters.splice(this.waiters.indexOf(w), 1); w.resolve(d); }
      this.onPush(d);
    });
  }
  get wired() { return WIRED_VIDS.includes(this.dev.vendorId); }
  // Sends one packet; resolves with the matching reply, or null after 500 ms (as the official driver does).
  send(bytes, match = () => true, push = false) {
    const run = () => new Promise(resolve => {
      const w = { match, resolve, push };
      this.waiters.push(w);
      setTimeout(() => { const i = this.waiters.indexOf(w); if (i >= 0) { this.waiters.splice(i, 1); resolve(null); } }, 500);
      this.dev.sendReport(bytes[0], new Uint8Array(pad(bytes.slice(1), 63))).catch(err => { console.error(err); resolve(null); });
    });
    return (this.queue = this.queue.then(run, run));
  }
  async info() { return parseInfo(await this.send(CMD.info, d => d[0] === 82 || (d[0] === 240 && d[1] === 82))); }
  async version() {
    return parseVersion(await this.send(CMD.version, d => d[0] === 4))
      ?? parseVersion(await this.send(CMD.versionLegacy, d => d[0] !== 4)) ?? '0.0.0';
  }
  async awake() { const r = await this.send(CMD.status, d => d[0] === 237 || (d[0] === 240 && d[1] === 237), true); return !r || r[7] === 2; }
  async config(defaults) { return parseConfig((await this.send(CMD.readConfig, d => d[0] === 14)) || [], defaults); }
  async keys() { return parseKeys(await this.send(CMD.readKeys, d => d[0] === 8)) || DEFAULT_KEYS.map(k => ({ ...k })); }
  async battery() { const r = await this.send(CMD.battery, d => d[0] === 48, true); return r ? { level: r[7], charging: !!r[8] } : null; }
  setConfig(c) { return this.send(encodeConfig(c)); }
  setKeys(k) { return this.send(encodeKeys(k)); }
  async setMacros(macros) { for (const p of encodeMacros(macros)) await this.send(p); return this.send(CMD.macroCommit); }
}
