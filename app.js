import { Mouse, DEFAULT_KEYS, macroKey, macroBytes, MACRO_BYTES } from './protocol.js';
import { FILTERS, MODEL_NAMES, identify } from './models.js';
import { init as motion } from './assets/motion/motion.js';

motion();

const $ = s => document.querySelector(s);
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat()); return e; };
const svg = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const fmt = n => n.toLocaleString('en-US');

// ---------- key tables ----------
const HID = {};
'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((c, i) => (HID['Key' + c] = [4 + i, c]));
'1234567890'.split('').forEach((c, i) => (HID['Digit' + c] = [30 + i, c]));
for (let i = 1; i <= 12; i++) HID['F' + i] = [57 + i, 'F' + i];
for (let i = 13; i <= 24; i++) HID['F' + i] = [91 + i, 'F' + i];
'123456789'.split('').forEach((c, i) => (HID['Numpad' + c] = [89 + i, 'Num ' + c]));
Object.assign(HID, {
  Enter:[40,'Enter'], Escape:[41,'Esc'], Backspace:[42,'Backspace'], Tab:[43,'Tab'], Space:[44,'Space'], Minus:[45,'-'], Equal:[46,'='],
  BracketLeft:[47,'['], BracketRight:[48,']'], Backslash:[49,'\\'], Semicolon:[51,';'], Quote:[52,"'"], Backquote:[53,'`'], Comma:[54,','],
  Period:[55,'.'], Slash:[56,'/'], CapsLock:[57,'Caps Lock'], PrintScreen:[70,'Print Screen'], ScrollLock:[71,'Scroll Lock'], Pause:[72,'Pause'],
  Insert:[73,'Insert'], Home:[74,'Home'], PageUp:[75,'Page Up'], Delete:[76,'Delete'], End:[77,'End'], PageDown:[78,'Page Down'],
  ArrowRight:[79,'→'], ArrowLeft:[80,'←'], ArrowDown:[81,'↓'], ArrowUp:[82,'↑'], NumLock:[83,'Num Lock'], NumpadDivide:[84,'Num /'],
  NumpadMultiply:[85,'Num *'], NumpadSubtract:[86,'Num -'], NumpadAdd:[87,'Num +'], NumpadEnter:[88,'Num Enter'], Numpad0:[98,'Num 0'],
  NumpadDecimal:[99,'Num .'], ContextMenu:[101,'Menu'],
  ControlLeft:[224,'Ctrl'], ShiftLeft:[225,'Shift'], AltLeft:[226,'Alt'], MetaLeft:[227,'Win'],
  ControlRight:[228,'Right Ctrl'], ShiftRight:[229,'Right Shift'], AltRight:[230,'Right Alt'], MetaRight:[231,'Right Win'],
});
const HID_NAME = Object.fromEntries(Object.values(HID));

const C = (name, mods, key) => [name, 16, mods, key]; // a shortcut: Ctrl 1, Shift 2, Alt 4, Win 8
const ACTIONS = {
  Mouse: [['Left click',32,1],['Right click',32,2],['Middle click',32,4],['Back',32,8],['Forward',32,16],
          ['Scroll up',33,56,1],['Scroll down',33,56,255],['Disabled',32,0]],
  DPI: [['DPI cycle',33,85],['DPI up',240,1,1],['DPI down',240,1,2]],
  Media: [['Play / pause',48,205],['Next track',48,181],['Previous track',48,182],['Stop',48,183],['Mute',48,226],
          ['Volume up',48,233],['Volume down',48,234],['Media player',48,131,1]],
  System: [['Brightness up',48,111],['Brightness down',48,112],
           ['Browser home',48,35,2],['Browser back',48,36,2],['Browser forward',48,37,2],['Browser refresh',48,39,2],['Browser stop',48,38,2],
           ['Browser search',48,33,2],['Browser favourites',48,42,2],['Calculator',48,146,1],['My computer',48,148,1],['Mail',48,138,1]],
  // the official driver's "Instruction" tab: ready-made shortcuts
  Editing: [C('Copy (Ctrl + C)',1,6),C('Paste (Ctrl + V)',1,25),C('Cut (Ctrl + X)',1,27),C('Undo (Ctrl + Z)',1,29),C('Redo (Ctrl + Y)',1,28),
            C('Select all (Ctrl + A)',1,4),C('Save (Ctrl + S)',1,22),C('Open (Ctrl + O)',1,18),C('New (Ctrl + N)',1,17),
            C('New tab (Ctrl + T)',1,23),C('Close tab (Ctrl + W)',1,26),C('Zoom in (Ctrl + =)',1,46),C('Zoom out (Ctrl + -)',1,45),C('Reset zoom (Ctrl + 0)',1,39)],
  Navigation: [C('Go back (Alt + Left)',4,80),C('Go forward (Alt + Right)',4,79)],
  Windows: [C('Task view (Win + Tab)',8,43),C('Show desktop (Win + D)',8,7),C('File Explorer (Win + E)',8,8),C('Settings (Win + I)',8,12),
            C('Lock screen (Win + L)',8,15),C('Search (Win + S)',8,22),C('Run (Win + R)',8,21),C('Quick link menu (Win + X)',8,27),
            C('Notifications (Win + A)',8,4),C('Cast (Win + K)',8,14),C('Taskbar apps (Win + T)',8,23),C('System tray (Win + B)',8,5),
            C('Game Bar (Win + G)',8,10),C('Emoji (Win + .)',8,55),C('Magnifier (Win + =)',8,46),C('Accessibility (Win + U)',8,24),C('Narrator (Win + Ctrl + Enter)',9,40)],
  Apps: [C('Switch apps (Alt + Tab)',4,43),C('Next app (Alt + Esc)',4,41),C('Close app (Alt + F4)',4,61),C('Task Manager (Ctrl + Shift + Esc)',3,41),C('Start menu (Ctrl + Esc)',1,41)],
};
const keyId = k => [k.type, k.code1, k.code2 || 0, k.code3 || 0].join(',');
const MODS = [[1,'Ctrl'],[2,'Shift'],[4,'Alt'],[8,'Win'],[16,'Right Ctrl'],[32,'Right Shift'],[64,'Right Alt'],[128,'Right Win']];
const comboName = (mods, code) => [...MODS.filter(([b]) => mods & b).map(([, n]) => n), code ? HID_NAME[code] || `Key ${code}` : ''].filter(Boolean).join(' + ');
function keyName(k) {
  for (const list of Object.values(ACTIONS)) {
    const a = list.find(a => keyId({ type: a[1], code1: a[2], code2: a[3] }) === keyId({ ...k, code3: 0 }));
    if (a) return a[0];
  }
  if (k.type === 16) return comboName(k.code1, k.code2);
  if (k.type === 112) return `Macro: ${macros[k.code1]?.name ?? '#' + (k.code1 + 1)}`;
  return `Unknown (${keyId(k)})`;
}

const BUTTONS = [['Left button'], ['Right button'], ['Middle button', 'Wheel click'], ['Back', 'Rear side button'], ['Forward', 'Front side button'], ['DPI button', 'Behind the wheel']];
const STAGE_COLORS = ['#ff3b30', '#34c759', '#3478f6', '#32d2e0', '#ffd60a', '#b45cd6']; // the mouse's own stage LEDs
const LIGHTS = ['Wave', 'Neon', 'Touring flash', 'Yo-yo ball', 'One-way flash', 'Circular breathing', 'Off'];
const RATES = [125, 250, 500, 1000];

// ---------- state ----------
let mouse = null, model = null, cfg = null, keys = null, fw = '0.0.0', selSlot = -1;
let macros = JSON.parse(localStorage.getItem('njweb-macros') || localStorage.getItem('nj08mc-macros') || '[]');
let current = 0, recording = false;
const saveMacrosLocal = () => localStorage.setItem('njweb-macros', JSON.stringify(macros));
const clampDpi = v => Math.min(model.dpiMax, Math.max(model.dpiMin, Math.round((+v || model.dpiMin) / 50) * 50));

// ---------- feedback ----------
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}
function saving(p) {
  return p.then(r => { toast('Saved to mouse'); return r; }, e => toast(`Not saved: ${e.message}`));
}
function ask(title, body, yes = 'Continue') {
  const d = $('#ask'); $('#askTitle').textContent = title; $('#askBody').textContent = body; $('#askYes').textContent = yes;
  d.showModal();
  return new Promise(res => { $('#askYes').onclick = () => { d.close(); res(true); }; $('#askNo').onclick = () => { d.close(); res(false); }; d.oncancel = () => res(false); });
}
let cfgTimer;
function pushConfig(delay = 0) {
  renderFacts();
  clearTimeout(cfgTimer);
  cfgTimer = setTimeout(() => saving(mouse.setConfig(cfg)), delay);
}
const pushKeys = () => saving(mouse.setKeys(keys));

// ---------- mouse colour (only the drawing; nothing is sent to the mouse) ----------
function setShell(c) {
  document.documentElement.dataset.shell = c; localStorage.setItem('njweb-shell', c);
  document.querySelectorAll('.swatches button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.shell === c)));
}
setShell(localStorage.getItem('njweb-shell') === 'white' ? 'white' : 'black');
document.querySelectorAll('.swatches button').forEach(b => (b.onclick = () => setShell(b.dataset.shell)));

// ---------- connection ----------
$('#modelList').replaceChildren( // the HTML holds a static copy for search engines; this keeps it in step with models.js
...MODEL_NAMES.map(n => h('li', { textContent: n })));
if (!('hid' in navigator)) { $('#noHid').hidden = false; $('#btnConnect').disabled = true; }

const pick = devs => devs
  .filter(d => FILTERS.some(f => f.vendorId === d.vendorId && f.productId === d.productId) && d.collections.some(c => c.usagePage === 0xff01))
  .sort((a, b) => a.vendorId - b.vendorId)[0]; // cable before receiver, as the official driver does

function view(name) {
  $('.connect').hidden = name !== 'connect'; $('#studio').hidden = name !== 'studio';
  $('#btnDisconnect').hidden = $('#crumb').hidden = $('#devInfo').hidden = name !== 'studio';
  document.querySelector('.skip-link').href = name === 'connect' ? '#main' : '#studio';
}

async function open(dev) {
  const btn = $('#btnConnect'); btn.disabled = true; btn.textContent = 'Connecting…';
  try {
    if (!dev.opened) await dev.open();
    mouse = new Mouse(dev);
    mouse.onPush = onPush;
    const id = await mouse.info();
    model = identify(id, dev.productId);
    fw = await mouse.version();
    cfg = await mouse.config(model.defaults);
    cfg.dpi = cfg.dpi.map(clampDpi);
    keys = await mouse.keys();
    $('#dName').textContent = $('#cModel').textContent = model.name;
    $('#dSub').textContent = mouse.wired ? 'USB cable' : '2.4G receiver';
    $('#fFw').textContent = fw;
    $('#fId').textContent = id || `USB ${dev.vendorId.toString(16)}:${dev.productId.toString(16)}`;
    view('studio'); renderAll();
    if (!model.known) toast('Unknown model: using safe limits. Please report its model ID.');
    if (!mouse.wired) $('#asleep').hidden = await mouse.awake();
    // asked on the cable too, as the official driver does: that's when it's charging
    const b = await mouse.battery();
    if (b && b.level > 0) showBattery(b.level, b.charging);
  } catch (e) {
    console.error(e); toast(`Couldn't open the mouse. Close the NACODEX app and try again. (${e.message})`);
  } finally { btn.disabled = !('hid' in navigator); btn.textContent = 'Connect mouse'; }
}
function close() { mouse = null; stopRec(); view('connect'); $('#battRow').hidden = true; }
function showBattery(level, charging) {
  level = Math.min(100, Math.max(0, level));
  const bar = $('#battLevel');
  countTo($('#rBatt'), level, String); $('#battLabel').textContent = charging ? 'Charging' : 'Battery'; $('#battBolt').toggleAttribute('hidden', !charging); // an svg has no .hidden property
  bar.style.setProperty('--w', level + '%');
  bar.classList.toggle('low', level <= 20 && level > 10); bar.classList.toggle('crit', level <= 10);
  $('#battRow').title = `Battery ${level}%${charging ? ', charging' : ''}`; $('#battRow').hidden = false;
}
function onPush(d) {
  if (d[0] === 250 && d[8] !== 208 && cfg) { // the DPI button (or polling) changed on the mouse itself
    cfg.dpi_index = d[8] - 1; cfg.report_rate = d[9] - 1; renderDpi(); renderFacts(); renderSettings();
  }
  if (d[0] === 48 && d[7] > 0) showBattery(d[7], !!d[8]);
  if (d[0] === 237 && mouse && !mouse.wired) $('#asleep').hidden = d[8] === 2 || d[7] === 2;
}

$('#btnConnect').onclick = async () => {
  const dev = pick(await navigator.hid.requestDevice({ filters: FILTERS }).catch(() => []));
  if (dev) open(dev); else toast('No supported mouse was picked.');
};
// Disconnect also drops the browser's permission, so a reload stays on the start page instead of reconnecting
$('#btnDisconnect').onclick = async () => {
  const d = mouse?.dev; close(); await d?.close();
  for (const x of await navigator.hid.getDevices()) await x.forget?.();
};
// ---------- report a problem: opens a pre-filled GitHub issue; screenshots are pasted there ----------
const diagnostics = () => [
  `Model: ${mouse ? model.name : 'not connected'}`,
  ...(mouse ? [`Model ID: ${$('#fId').textContent}`, `Firmware: ${fw}`, `Connection: ${$('#dSub').textContent}`] : []),
  `Browser: ${navigator.userAgent}`,
  `WebHID: ${'hid' in navigator ? 'yes' : 'no'}`,
].join('\n');
$('#btnReport').onclick = () => { $('#repDiagText').textContent = diagnostics(); $('#report').showModal(); };
$('#repCancel').onclick = () => $('#report').close();
$('#repForm').onsubmit = () => {
  const steps = $('#repSteps').value.trim();
  const body = [
    `### What happened\n${$('#repWhat').value.trim()}`,
    steps && `### Steps to reproduce\n${steps}`,
    $('#repDiag').checked && `### Diagnostics\n\`\`\`\n${diagnostics()}\n\`\`\``,
    '### Screenshots\n<!-- Paste or drag screenshots here -->',
  ].filter(Boolean).join('\n\n');
  window.open('https://github.com/Kanto065/nacodex-web-driver/issues/new?' + new URLSearchParams({ title: $('#repT').value.trim(), body }), '_blank', 'noopener');
};

if ('hid' in navigator) {
  navigator.hid.getDevices().then(d => { const dev = pick(d); if (dev) open(dev); });
  navigator.hid.addEventListener('disconnect', e => { if (e.device === mouse?.dev) { close(); toast('The mouse was unplugged.'); } });
  navigator.hid.addEventListener('connect', e => { if (!mouse && pick([e.device])) open(e.device); });
}

// ---------- tabs ----------
const tabs = [...document.querySelectorAll('[role=tab]')];
function showTab(tab) {
  stopRec();
  tabs.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $('#' + t.getAttribute('aria-controls')).hidden = !on; });
  // say where we are, and light up on the mouse what this tab controls
  $('#studio').dataset.tab = tab.id; $('#cTab').textContent = tab.textContent;
  if (keys) mapNote();
  $('#' + tab.getAttribute('aria-controls')).querySelectorAll('.seg').forEach(s => placeInd(s, false));
}
function mapNote() {
  const tab = $('#studio').dataset.tab, hasMacro = keys.slice(0, model.buttons).some(k => k.type === 112);
  $('#mapNote').textContent = { 't-dpi': 'The coloured light shows the stage', 't-buttons': 'Click a button to change it', 't-settings': model.lighting && cfg.light_mode !== 6 ? `Light at the back: ${LIGHTS[cfg.light_mode]} (preview)` : 'Stored in the mouse, not this computer',
    't-macros': hasMacro ? 'Marked buttons play a macro' : '' }[tab] || '';
}
tabs.forEach((t, i) => {
  t.onclick = () => showTab(t);
  t.onkeydown = e => {
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (n) { const next = tabs[(i + n + tabs.length) % tabs.length]; showTab(next); next.focus(); }
  };
});

// ---------- rendering ----------
// A row of choices; the highlight slides from the old choice to the new one.
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function seg(el, options, value, onPick) {
  const ind = el.querySelector(':scope > .seg-ind') || h('span', { className: 'seg-ind', ariaHidden: 'true' });
  el.replaceChildren(ind, ...options.map(([label, v]) => h('button', { type: 'button', ariaPressed: String(v === value), onclick: () => onPick(v) }, label)));
  placeInd(el, true);
}
function placeInd(el, animate) {
  const ind = el.querySelector(':scope > .seg-ind'), b = el.querySelector('[aria-pressed=true]');
  if (!ind) return;
  ind.style.opacity = b ? '' : '0';
  if (!b || !b.offsetWidth) return; // in a hidden tab: placed when the tab opens
  const to = { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }, from = el._at;
  Object.assign(ind.style, { width: to.w + 'px', height: to.h + 'px', transform: `translate(${to.x}px, ${to.y}px)` });
  if (animate && from && (from.x !== to.x || from.y !== to.y) && !still())
    ind.animate([{ transform: `translate(${from.x}px, ${from.y}px) scale(${from.w / to.w}, ${from.h / to.h})` }, { transform: `translate(${to.x}px, ${to.y}px)` }],
      { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  el._at = to;
}
// A figure counts from its old value to the new one.
function countTo(el, to, format = fmt) {
  const from = +(el.dataset.v ?? String(el.textContent).replace(/\D/g, '')) || 0;
  el.dataset.v = to; cancelAnimationFrame(el._raf);
  if (from === to || still()) { el.textContent = format(to); return; }
  const t0 = performance.now(), d = 450;
  const step = t => { const k = Math.min(1, (t - t0) / d); el.textContent = format(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (k < 1) el._raf = requestAnimationFrame(step); };
  el._raf = requestAnimationFrame(step);
}
function renderAll() { renderSchematic(); renderDpi(); renderButtons(); renderSettings(); renderMacros(); renderFacts(); }
function renderFacts() {
  const i = cfg.dpi_index;
  countTo($('#rDpi'), cfg.dpi[i]);
  // one pip per stage, the one in use in its light colour
  $('#dpiPips').replaceChildren(...Array.from({ length: cfg.dpi_count }, (_, n) => h('i', n === i ? { className: 'on', style: `background:${STAGE_COLORS[i]}` } : {})));
  $('#dpiTile').title = `Stage ${i + 1} of ${cfg.dpi_count}`;
  $('#studio').style.setProperty('--led', STAGE_COLORS[i]); // the DPI light on the drawing
  // the light under the mouse, previewed around the drawing
  const g = $('#glow'), lit = model.lighting && cfg.light_mode !== 6;
  g.hidden = !lit; g.dataset.fx = cfg.light_mode;
  if (lit && g.dataset.shape !== model.shape.symbol) { // the glow takes the outline of the connected model's drawing
    const d = document.querySelector(`#${model.shape.clip} path`).getAttribute('d');
    g.dataset.shape = model.shape.symbol; g.style.setProperty('--h', model.shape.h);
    g.style.setProperty('--shape', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 282 ${model.shape.h}'><path d='${d}'/></svg>`)}")`);
  }
  mapNote();
  // polling: the four rates as steps, filled up to the one in use
  const rate = mouse.wired ? 3 : cfg.report_rate; // the cable always runs at 1000 Hz
  countTo($('#fRate'), RATES[rate] ?? 0, String);
  $('#ratePips').replaceChildren(...RATES.map((_, n) => h('i', n <= rate ? { className: 'on' } : {})));
  $('#rateTile').title = `${RATES[rate] ?? '?'} reports per second`;
}

// Top view of the mouse; each button is a target that opens its row on the Buttons tab.
function renderSchematic() {
  // the same drawing as the landing page (the #nj08 symbol, traced from the official driver's render),
  // with a clickable area over each button
  const m = model.shape, { cx, split } = m, [wx, wy, ww, wh] = m.wheel, [c0, c1, cy] = m.channel || [cx, cx, 0];
  const s = svg('svg', { viewBox: `0 0 282 ${m.h}`, role: 'group', 'aria-label': 'Mouse buttons' });
  s.append(svg('use', { href: '#' + m.symbol, width: 282, height: m.h }));
  const clip = `url(#${m.clip})`, side = ([y, hh]) => svg('rect', { x: -2, y, width: 14, height: hh, rx: 5, 'clip-path': clip });
  const dpi = m.dpi ? svg('rect', { x: m.dpi[0] - 3, y: m.dpi[1] - 3, width: m.dpi[2] + 6, height: m.dpi[3] + 6, rx: m.dpi[2] / 2 + 3 })
    : svg('rect', { x: cx - 12, y: wy + wh + 8, width: 24, height: 16, rx: 6 }); // a DPI button on top, behind the wheel
  const parts = [
    [0, svg('path', { d: `M0 0H${c0}V${cy}H${cx}V${split}H0Z`, 'clip-path': clip })],
    [1, svg('path', { d: `M${c1} 0H282V${split}H${cx}V${cy}H${c1}Z`, 'clip-path': clip })],
    [2, svg('rect', { x: wx - 3, y: wy - 6, width: ww + 6, height: wh + 12, rx: 14 }), 'wheel'],
    [4, side(m.sides[0]), 'side'],
    [3, side(m.sides[1]), 'side'],
    [5, dpi, m.dpi ? 'dpi' : 'led'],
  ].filter(([slot]) => slot < model.buttons);
  for (const [slot, el, kind] of parts) {
    el.setAttribute('class', ['hit', kind, slot === selSlot && 'sel', keys[slot].type === 112 && 'has-macro'].filter(Boolean).join(' '));
    el.dataset.slot = slot; el.setAttribute('vector-effect', 'non-scaling-stroke');
    el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `${BUTTONS[slot][0]}: ${keyName(keys[slot])}`);
    const title = svg('title', {}); title.textContent = `${BUTTONS[slot][0]}: ${keyName(keys[slot])}`; el.append(title);
    const go = () => { selSlot = slot; showTab($('#t-buttons')); renderButtons(); renderSchematic(); $('#btn' + slot)?.focus(); };
    el.addEventListener('click', go);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    s.append(el);
  }
  $('#schematic').replaceChildren(s);
  mapNote();
}

function renderDpi() {
  seg($('#dpiCount'), [1, 2, 3, 4, 5, 6].map(n => [String(n), n]), cfg.dpi_count, n => {
    cfg.dpi_count = n; cfg.dpi_index = Math.min(cfg.dpi_index, n - 1); renderDpi(); pushConfig();
  });
  $('#dpiRange').textContent = `${fmt(model.dpiMin)}–${fmt(model.dpiMax)} DPI, steps of 50`;
  $('#stages').replaceChildren(...cfg.dpi.map((v, i) => {
    const off = i >= cfg.dpi_count, active = i === cfg.dpi_index;
    const num = h('input', { type: 'number', min: model.dpiMin, max: model.dpiMax, step: 50, value: v, disabled: off, className: 'num', ariaLabel: `Stage ${i + 1} DPI` });
    // logarithmic, so the everyday 400-3200 range gets most of the track instead of the first tenth
    const span = Math.log(model.dpiMax / model.dpiMin), toPos = d => Math.round(1000 * Math.log(d / model.dpiMin) / span);
    const rng = h('input', { type: 'range', className: 'dpi-range', min: 0, max: 1000, value: toPos(v), disabled: off, ariaLabel: `Stage ${i + 1} DPI slider` });
    rng.style.setProperty('--c', STAGE_COLORS[i]);
    const show = d => { rng.value = toPos(d); rng.style.setProperty('--p', rng.value / 10 + '%'); rng.setAttribute('aria-valuetext', `${d} DPI`); };
    show(v);
    const set = (x, delay) => { x = clampDpi(x); cfg.dpi[i] = x; num.value = x; show(x); pushConfig(delay); };
    rng.oninput = () => { const d = clampDpi(model.dpiMin * Math.exp(rng.value / 1000 * span)); cfg.dpi[i] = d; num.value = d; rng.style.setProperty('--p', rng.value / 10 + '%'); rng.setAttribute('aria-valuetext', `${d} DPI`); pushConfig(350); };
    num.onchange = () => set(num.value, 0);
    const pickBtn = h('button', { type: 'button', className: 'pick', disabled: off, ariaPressed: String(active), ariaLabel: `Use stage ${i + 1} now`,
      onclick: () => { cfg.dpi_index = i; renderDpi(); pushConfig(); } },
      h('i', { style: `background:${STAGE_COLORS[i]}` }), h('span', { textContent: `Stage ${i + 1}` }), active ? h('em', { textContent: 'in use' }) : []);
    return h('div', { className: 'stage' + (active ? ' active' : '') + (off ? ' off' : '') }, pickBtn, rng, num);
  }));
}

function renderButtons() {
  $('#buttons').replaceChildren(...keys.slice(0, model.buttons).map((k, i) => {
    const sel = h('select', { id: 'btn' + i },
      Object.entries(ACTIONS).map(([g, list]) => h('optgroup', { label: g },
        list.map(a => h('option', { value: keyId({ type: a[1], code1: a[2], code2: a[3] }), textContent: a[0] })))),
      h('optgroup', { label: 'Keyboard' }, h('option', { value: 'capture', textContent: 'Key or shortcut…' })),
      macros.length ? h('optgroup', { label: 'Macros' }, macros.map((m, j) => h('option', { value: 'macro:' + j, textContent: m.name }))) : []);
    const cur = k.type === 112 ? 'macro:' + k.code1 : keyId(k);
    if (![...sel.options].some(o => o.value === cur)) sel.prepend(h('option', { value: cur, textContent: keyName(k) }));
    sel.value = cur;
    const cap = h('input', { type: 'text', readOnly: true, hidden: true, placeholder: 'Press a key or shortcut', ariaLabel: `New key for ${BUTTONS[i][0]}`, style: 'width:220px' });
    cap.onkeydown = e => {
      e.preventDefault();
      if (e.key === 'Escape' && !e.ctrlKey) { cap.hidden = true; sel.value = cur; return; }
      const code = HID[e.code]?.[0]; if (!code) return;
      const mods = (e.ctrlKey ? 1 : 0) | (e.shiftKey ? 2 : 0) | (e.altKey ? 4 : 0) | (e.metaKey ? 8 : 0);
      if (code >= 224) { cap.value = comboName(mods, 0) + ' + …'; return; } // wait for the main key
      setKey(i, { type: 16, code1: mods, code2: code, code3: 0 });
    };
    cap.onblur = () => { if (!cap.hidden) { cap.hidden = true; sel.value = cur; } };
    sel.onchange = () => {
      if (sel.value === 'capture') { cap.hidden = false; cap.value = ''; cap.focus(); return; }
      if (sel.value.startsWith('macro:')) { const j = +sel.value.slice(6); return setKey(i, macroKey(j, macros[j])); }
      const [type, code1, code2, code3] = sel.value.split(',').map(Number);
      setKey(i, { type, code1, code2, code3 });
    };
    sel.onfocus = () => { selSlot = i; renderSchematic(); };
    const hot = on => $(`#schematic [data-slot="${i}"]`)?.classList.toggle('hot', on);
    return h('div', { className: 'row' + (i === selSlot ? ' sel' : ''), onmouseenter: () => hot(true), onmouseleave: () => hot(false) },
      h('label', { className: 'name', htmlFor: 'btn' + i }, BUTTONS[i][0], BUTTONS[i][1] ? h('small', { textContent: BUTTONS[i][1] }) : []),
      h('div', { className: 'ctl' }, sel, cap));
  }));
}
async function setKey(i, k) {
  const left = [...keys.slice(0, model.buttons)]; left[i] = k;
  if (!left.some(x => x.type === 32 && x.code1 === 1) &&
      !await ask('No left click left', 'After this change no button does a left click. You can still use the keyboard to undo it.', 'Change anyway')) return renderButtons();
  keys[i] = k; renderButtons(); renderSchematic(); pushKeys();
}
$('#btnResetDpi').onclick = async () => {
  const d = model.defaults, list = d.dpi.slice(0, d.dpi_count).map(fmt).join(', ');
  if (!await ask('Reset DPI?', `The stages go back to how the mouse shipped: ${list}, with ${fmt(d.dpi[d.dpi_index])} in use.`, 'Reset DPI')) return;
  Object.assign(cfg, { dpi: [...d.dpi], dpi_count: d.dpi_count, dpi_index: d.dpi_index });
  renderDpi(); pushConfig();
};
$('#btnResetKeys').onclick = async () => {
  if (!await ask('Reset all buttons?', 'Every button goes back to what it did out of the box.', 'Reset buttons')) return;
  keys = DEFAULT_KEYS.map(k => ({ ...k })); renderButtons(); renderSchematic(); pushKeys();
};

function renderSettings() {
  // every setting is a choice with each option named, so you never have to guess what "on" means
  const pick = (id, options, value, set) => seg($(id), options, value, v => { set(v); renderSettings(); pushConfig(); });
  $('#rateNote').textContent = mouse.wired ? 'On the cable the mouse always reports 1000 times a second. The choice opens on the 2.4G receiver.'
    : 'How often the mouse reports to the computer. Higher feels quicker, lower saves battery.';
  if (mouse.wired) seg($('#rate'), [['1000 Hz', 3]], 3, () => {});
  else pick('#rate', RATES.map((r, v) => [r === 1000 ? '1000 Hz' : String(r), v]), cfg.report_rate, v => (cfg.report_rate = v));
  pick('#scroll', [['Standard', 0], ['Reversed', 1]], cfg.scroll_flag ? 1 : 0, v => (cfg.scroll_flag = v));
  renderSleep();
  pick('#wake', [['Moving or clicking', 1], ['Clicking only', 0]], cfg.wakeup_flag ? 1 : 0, v => (cfg.wakeup_flag = v));
  $('#lightCard').hidden = !model.lighting;
  pick('#light', LIGHTS.map((n, v) => [[h('i', { className: `fx-dot fx${v}` }), n], v]), cfg.light_mode, v => (cfg.light_mode = v));
}
// sleep: any minute from 1 to 100 like the official app, on a log slider (1-10 min gets room), quick picks under it, and Never
let lastSleep = 10;
function renderSleep() {
  const never = cfg.sleep_light === 0, cur = never ? lastSleep : cfg.sleep_light;
  if (!never) lastSleep = cur;
  const span = Math.log(100), pos = m => Math.round(1000 * Math.log(m) / span);
  const rng = h('input', { type: 'range', className: 'dpi-range', min: 0, max: 1000, value: pos(cur), ariaLabel: 'Sleep after, minutes' });
  const val = h('b', { className: 'sleep-val' });
  const show = m => { rng.style.setProperty('--p', rng.value / 10 + '%'); val.textContent = never ? 'Never' : `${m} min`; rng.setAttribute('aria-valuetext', never ? 'never' : `${m} minutes`); };
  const set = (m, delay) => { cfg.sleep_light = lastSleep = m; pushConfig(delay); };
  rng.oninput = () => {
    const m = Math.max(1, Math.min(100, Math.round(Math.exp(rng.value / 1000 * span))));
    if (cfg.sleep_light === 0) return set(m, 0), renderSleep(); // leaving Never redraws the whole control
    set(m, 350); show(m);
  };
  const ticks = [1, 5, 10, 30, 100].map(m => h('button', { type: 'button', className: 'tick' + (!never && m === cur ? ' on' : ''), style: `--at:${pos(m) / 1000}`,
    onclick: () => { set(m, 0); renderSleep(); } }, String(m)));
  const nev = h('button', { type: 'button', className: 'btn btn--secondary never', ariaPressed: String(never),
    onclick: () => { never ? set(lastSleep, 0) : (cfg.sleep_light = 0, pushConfig()); renderSleep(); } }, 'Never');
  $('#sleep').classList.toggle('is-never', never);
  $('#sleep').replaceChildren(rng, val, nev, h('div', { className: 'ticks' }, ticks));
  show(cur);
}
$('#btnFactory').onclick = async () => {
  if (!await ask('Restore factory settings?', 'DPI, buttons, polling rate, sleep and lighting go back to how the mouse shipped. Macros stay.', 'Restore')) return;
  cfg = structuredClone(model.defaults); keys = DEFAULT_KEYS.map(k => ({ ...k }));
  await saving(mouse.setConfig(cfg).then(() => mouse.setKeys(keys)));
  renderAll();
};

// ---------- macros ----------
const MACRO_TYPES = [[0, 'Play a set number of times'], [2, 'Repeat while held'], [3, 'Repeat until another button'], [4, 'Repeat until pressed again']];
const MOUSE_BTNS = [[1, 'Left'], [2, 'Right'], [4, 'Middle'], [8, 'Back'], [16, 'Forward']];
const stepName = s => (s.mouse ? `${MOUSE_BTNS.find(b => b[0] === s.code)?.[1]} mouse button` : HID_NAME[s.code] || `Key ${s.code}`) + (s.down ? ' down' : ' up');
const newer = (a, b) => a.split('.').map(Number).reduce((r, x, i) => r || x - (b.split('.')[i] | 0), 0) >= 0;

function renderMacros() {
  current = Math.min(current, Math.max(0, macros.length - 1));
  $('#mlist').replaceChildren(...macros.map((m, i) => h('li', {}, h('button', { type: 'button', textContent: m.name, ariaCurrent: String(i === current),
    onclick: () => { stopRec(); current = i; renderMacros(); } }))));
  const m = macros[current];
  if (!m) return $('#medit').replaceChildren(h('p', { className: 'empty', textContent: 'No macros yet. Create one, record your keys, then save it to the mouse.' }));
  const type4 = fw === '0.0.0' || newer(fw, '2.0.0');
  const typeSel = h('select', { id: 'mtype', onchange: () => { m.type = +typeSel.value; changed(true); } },
    MACRO_TYPES.map(([v, n]) => h('option', { value: v, textContent: n + (v === 4 && !type4 ? ' (firmware 2.0 or newer)' : ''), disabled: v === 4 && !type4, defaultSelected: v === m.type })));
  const rep = h('input', { type: 'number', min: 1, max: 255, value: m.repeat || 1, className: 'num', ariaLabel: 'Times to play',
    onchange: () => { m.repeat = Math.min(255, Math.max(1, +rep.value || 1)); rep.value = m.repeat; changed(); } });
  const addMouse = h('select', { ariaLabel: 'Add a mouse click', style: 'min-width:0', onchange: () => {
    const code = +addMouse.value; if (!code) return;
    m.steps.push({ mouse: true, code, down: true, delay: 50 }, { mouse: true, code, down: false, delay: 50 }); changed(true);
  } }, h('option', { value: 0, textContent: 'Add a mouse click…' }), MOUSE_BTNS.map(([v, n]) => h('option', { value: v, textContent: n + ' click' })));
  const used = macroBytes(macros), full = used > MACRO_BYTES;
  $('#medit').replaceChildren(
    h('div', { className: 'rows', style: 'margin-top:0' },
      h('div', { className: 'row' }, h('label', { className: 'name', htmlFor: 'mname', textContent: 'Name' }),
        h('div', { className: 'ctl' }, h('input', { type: 'text', id: 'mname', value: m.name, maxLength: 24, onchange: e => { m.name = e.target.value.trim() || 'Macro'; changed(true); } }))),
      h('div', { className: 'row' }, h('label', { className: 'name', htmlFor: 'mtype', textContent: 'When pressed' }),
        h('div', { className: 'ctl' }, typeSel, m.type === 0 ? [rep, h('span', { className: 'muted', textContent: 'times' })] : []))),
    h('div', { className: 'ctl', style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:16px' },
      h('button', { type: 'button', id: 'btnRec', className: 'btn btn--secondary' + (recording ? ' rec' : ''), textContent: recording ? 'Stop recording' : 'Record keys',
        onclick: () => (recording ? stopRec() : startRec()) }),
      addMouse,
      h('button', { type: 'button', className: 'btn btn--secondary quiet', textContent: 'Clear steps', disabled: !m.steps.length, onclick: () => { m.steps = []; changed(true); } })),
    recording ? h('p', { className: 'muted', style: 'margin-top:8px', textContent: 'Type now. The gaps between keys are recorded as delays.' }) : [],
    m.steps.length
      ? h('div', { className: 'steps-table' }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', { textContent: '#' }), h('th', { textContent: 'Action' }), h('th', { textContent: 'Then wait (ms)' }), h('th', {}, h('span', { className: 'muted', textContent: '' })))),
          h('tbody', {}, m.steps.map((s, i) => h('tr', {}, h('td', { className: 'num muted', textContent: i + 1 }), h('td', { textContent: stepName(s) }),
            h('td', {}, h('input', { type: 'number', className: 'num', min: 1, max: 65535, value: s.delay, ariaLabel: `Delay after step ${i + 1}`,
              onchange: e => { s.delay = Math.min(65535, Math.max(1, +e.target.value || 1)); e.target.value = s.delay; changed(); } })),
            h('td', {}, h('button', { type: 'button', className: 'btn quiet x', textContent: 'Remove', ariaLabel: `Remove step ${i + 1}`, onclick: () => { m.steps.splice(i, 1); changed(true); } })))))))
      : h('p', { className: 'empty', textContent: 'No steps yet.' }),
    h('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:8px' },
      h('button', { type: 'button', className: 'btn btn--primary', textContent: 'Save macros to mouse', disabled: full, onclick: writeMacros }),
      h('button', { type: 'button', className: 'btn btn--secondary danger', textContent: 'Delete macro', onclick: deleteMacro }),
      h('div', { className: 'meter' + (full ? ' full' : ''), title: 'Macro memory' }, h('i', { style: `width:${Math.min(100, used / MACRO_BYTES * 100)}%` })),
      h('span', { className: full ? '' : 'muted', style: 'font-size:14px' + (full ? ';color:var(--err)' : ''), textContent: `${fmt(used)} of ${fmt(MACRO_BYTES)} bytes` })),
  );
}
function changed(rerender) { saveMacrosLocal(); if (rerender) { renderMacros(); renderButtons(); } }

let lastT = 0;
function onRecKey(e) {
  const code = HID[e.code]?.[0]; if (!code) return;
  e.preventDefault(); e.stopPropagation(); if (e.repeat) return;
  const m = macros[current], now = performance.now();
  if (m.steps.length) m.steps.at(-1).delay = Math.min(65535, Math.max(1, Math.round(now - lastT)));
  lastT = now; m.steps.push({ mouse: false, code, down: e.type === 'keydown', delay: 10 });
  changed(true);
  $('.steps-table')?.scrollTo({ top: 1e6 });
}
function startRec() { recording = true; lastT = performance.now(); addEventListener('keydown', onRecKey, true); addEventListener('keyup', onRecKey, true); renderMacros(); $('#btnRec')?.focus(); }
function stopRec() { if (!recording) return; recording = false; removeEventListener('keydown', onRecKey, true); removeEventListener('keyup', onRecKey, true); renderMacros(); }

async function writeMacros() {
  stopRec();
  // buttons carry the macro's play mode and repeat count, so they are rewritten too
  keys = keys.map(k => (k.type === 112 && macros[k.code1] ? macroKey(k.code1, macros[k.code1]) : k));
  await saving(mouse.setMacros(macros).then(() => mouse.setKeys(keys)));
  renderButtons();
}
async function deleteMacro() {
  if (!await ask('Delete this macro?', `"${macros[current].name}" is removed from this browser and the mouse. Buttons using it go back to their default.`, 'Delete')) return;
  stopRec();
  const i = current, before = JSON.stringify(keys);
  macros.splice(i, 1); saveMacrosLocal();
  keys = keys.map((k, j) => k.type !== 112 ? k : k.code1 === i ? { ...DEFAULT_KEYS[j] } : k.code1 > i ? { ...k, code1: k.code1 - 1 } : k);
  renderAll();
  await saving(mouse.setMacros(macros).then(() => JSON.stringify(keys) !== before && mouse.setKeys(keys)));
}
$('#btnNewMacro').onclick = () => {
  if (macros.length >= 32) return toast('The mouse holds 32 macros at most.');
  stopRec(); macros.push({ name: `Macro ${macros.length + 1}`, type: 0, repeat: 1, steps: [] }); current = macros.length - 1; changed(true);
  $('#mname')?.select();
};
