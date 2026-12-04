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

const ACTIONS = {
  Mouse: [['Left click',32,1],['Right click',32,2],['Middle click',32,4],['Back',32,8],['Forward',32,16],
          ['Scroll up',33,56,1],['Scroll down',33,56,255],['DPI cycle',33,85],['Disabled',32,0]],
  Media: [['Play / pause',48,205],['Next track',48,181],['Previous track',48,182],['Stop',48,183],['Mute',48,226],
          ['Volume up',48,233],['Volume down',48,234],['Media player',48,131,1]],
  System: [['Copy',16,1,6],['Paste',16,1,25],['Cut',16,1,27],['Brightness up',48,111],['Brightness down',48,112],
           ['Browser home',48,35,2],['Browser back',48,36,2],['Browser forward',48,37,2],['Browser refresh',48,39,2],
           ['Browser search',48,33,2],['Browser favourites',48,42,2],['Calculator',48,146,1],['My computer',48,148,1],['Mail',48,138,1]],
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
  const s = $('#save'); s.hidden = false; s.dataset.state = 'busy'; s.textContent = 'Saving…';
  return p.then(r => { s.dataset.state = 'ok'; s.textContent = 'Saved to mouse'; return r; },
    e => { s.dataset.state = 'error'; s.textContent = 'Not saved'; toast(e.message); });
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

// ---------- connection ----------
$('#modelList').append(...MODEL_NAMES.map(n => h('li', { textContent: n })));
if (!('hid' in navigator)) { $('#noHid').hidden = false; $('#btnConnect').disabled = true; }

const pick = devs => devs
  .filter(d => FILTERS.some(f => f.vendorId === d.vendorId && f.productId === d.productId) && d.collections.some(c => c.usagePage === 0xff01))
  .sort((a, b) => a.vendorId - b.vendorId)[0]; // cable before receiver, as the official driver does

function view(name) {
  $('.connect').hidden = name !== 'connect'; $('#studio').hidden = name !== 'studio';
  $('#btnDisconnect').hidden = name !== 'studio'; $('#save').hidden = true;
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
    $('#dName').textContent = model.name;
    $('#dSub').textContent = `${mouse.wired ? 'USB cable' : '2.4G receiver'} · firmware ${fw}`;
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
function close() { mouse = null; stopRec(); view('connect'); $('#battRow').hidden = $('#battSmall').hidden = true; }
function showBattery(level, charging) {
  level = Math.min(100, Math.max(0, level));
  const label = `Battery ${level}%${charging ? ', charging' : ''}`;
  for (const el of [$('#battBig'), $('#battSmall')]) {
    const lv = () => h('span', { className: 'lv num', textContent: level });
    el.replaceChildren(lv(), h('i', {}, lv()));
    el.style.setProperty('--w', level + '%');
    el.classList.toggle('full', level >= 98); el.classList.toggle('low', level <= 20 && level > 10); el.classList.toggle('crit', level <= 10);
    el.ariaLabel = label; el.title = label; el.hidden = false;
  }
  $('#battRow').hidden = false; $('#battNote').textContent = charging ? 'Charging' : '';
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
$('#btnDisconnect').onclick = async () => { const d = mouse?.dev; close(); await d?.close(); };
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
}
tabs.forEach((t, i) => {
  t.onclick = () => showTab(t);
  t.onkeydown = e => {
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (n) { const next = tabs[(i + n + tabs.length) % tabs.length]; showTab(next); next.focus(); }
  };
});

// ---------- rendering ----------
function seg(el, options, value, onPick) {
  el.replaceChildren(...options.map(([label, v]) => h('button', { type: 'button', textContent: label, ariaPressed: String(v === value), onclick: () => onPick(v) })));
}
function renderAll() { renderSchematic(); renderDpi(); renderButtons(); renderSettings(); renderMacros(); renderFacts(); }
function renderFacts() {
  const i = cfg.dpi_index;
  const r = $('#rDpi'), v = fmt(cfg.dpi[i]);
  if (r.textContent !== v) { r.textContent = v; r.classList.remove('roll'); void r.offsetWidth; r.classList.add('roll'); }
  $('#rDot').style.background = STAGE_COLORS[i];
  $('#rStage').textContent = `stage ${i + 1} of ${cfg.dpi_count}`;
  $('#fRate').textContent = `${RATES[cfg.report_rate] ?? '?'} Hz`;
}

// Top view of the mouse; each button is a target that opens its row on the Buttons tab.
function renderSchematic() {
  const s = svg('svg', { viewBox: '0 0 160 250', role: 'group', 'aria-label': 'Mouse buttons' });
  const body = 'M80 10C42 10 22 38 20 88L18 165C16 214 46 240 80 240S144 214 142 165L140 88C138 38 118 10 80 10Z';
  const clip = svg('clipPath', { id: 'mb' }); clip.append(svg('path', { d: body }));
  s.append(svg('defs', {}), svg('path', { d: body, class: 'body' }));
  s.firstChild.append(clip);
  const parts = [
    [0, svg('rect', { x: 0, y: 0, width: 79, height: 104, 'clip-path': 'url(#mb)' })],
    [1, svg('rect', { x: 81, y: 0, width: 79, height: 104, 'clip-path': 'url(#mb)' })],
    [2, svg('rect', { x: 71, y: 30, width: 18, height: 40, rx: 9 })],
    [4, svg('rect', { x: 6, y: 112, width: 10, height: 34, rx: 5 })],
    [3, svg('rect', { x: 6, y: 152, width: 10, height: 34, rx: 5 })],
    [5, svg('rect', { x: 73, y: 80, width: 14, height: 12, rx: 4 })],
  ].filter(([slot]) => slot < model.buttons);
  for (const [slot, el] of parts) {
    el.setAttribute('class', 'hit' + (slot === selSlot ? ' sel' : ''));
    el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `${BUTTONS[slot][0]}: ${keyName(keys[slot])}`);
    const title = svg('title', {}); title.textContent = `${BUTTONS[slot][0]}: ${keyName(keys[slot])}`; el.append(title);
    const go = () => { selSlot = slot; showTab($('#t-buttons')); renderButtons(); renderSchematic(); $('#btn' + slot)?.focus(); };
    el.addEventListener('click', go);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    s.append(el);
  }
  $('#schematic').replaceChildren(s);
}

function renderDpi() {
  seg($('#dpiCount'), [1, 2, 3, 4, 5, 6].map(n => [String(n), n]), cfg.dpi_count, n => {
    cfg.dpi_count = n; cfg.dpi_index = Math.min(cfg.dpi_index, n - 1); renderDpi(); pushConfig();
  });
  $('#dpiRange').textContent = `${fmt(model.dpiMin)}–${fmt(model.dpiMax)} DPI, steps of 50`;
  $('#stages').replaceChildren(...cfg.dpi.map((v, i) => {
    const off = i >= cfg.dpi_count, active = i === cfg.dpi_index;
    const num = h('input', { type: 'number', min: model.dpiMin, max: model.dpiMax, step: 50, value: v, disabled: off, className: 'num', ariaLabel: `Stage ${i + 1} DPI` });
    const rng = h('input', { type: 'range', min: model.dpiMin, max: model.dpiMax, step: 50, value: v, disabled: off, ariaLabel: `Stage ${i + 1} DPI slider` });
    const set = (x, delay) => { x = clampDpi(x); cfg.dpi[i] = x; num.value = x; rng.value = x; pushConfig(delay); };
    rng.oninput = () => { num.value = rng.value; set(rng.value, 350); };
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
    return h('div', { className: 'row' + (i === selSlot ? ' sel' : '') },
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
$('#btnResetKeys').onclick = async () => {
  if (!await ask('Reset all buttons?', 'Every button goes back to what it did out of the box.', 'Reset buttons')) return;
  keys = DEFAULT_KEYS.map(k => ({ ...k })); renderButtons(); renderSchematic(); pushKeys();
};

function renderSettings() {
  seg($('#rate'), RATES.map((r, v) => [r === 1000 ? '1000 Hz' : String(r), v]), cfg.report_rate, v => { cfg.report_rate = v; renderSettings(); pushConfig(); });
  seg($('#scroll'), [['Normal', 0], ['Reversed', 1]], cfg.scroll_flag, v => { cfg.scroll_flag = v; renderSettings(); pushConfig(); });
  seg($('#wake'), [['A click', 0], ['Moving or a click', 1]], cfg.wakeup_flag, v => { cfg.wakeup_flag = v; renderSettings(); pushConfig(); });
  seg($('#moveLight'), [['Lights stay on', 0], ['Lights turn off', 1]], cfg.move_light_flag, v => { cfg.move_light_flag = v; renderSettings(); pushConfig(); });
  $('#angle').checked = !!(cfg.sensor_flag & 1);
  $('#never').checked = cfg.sleep_light === 0;
  $('#sleepRow').hidden = cfg.sleep_light === 0;
  if (cfg.sleep_light) $('#sleep').value = cfg.sleep_light;
  sleepLabel();
  $('#lightCard').hidden = !model.lighting;
  $('#light').replaceChildren(...LIGHTS.map((n, v) => h('option', { value: v, textContent: n, defaultSelected: v === cfg.light_mode })));
  $('#light').value = cfg.light_mode;
}
const sleepLabel = () => ($('#sleepVal').textContent = `${$('#sleep').value} min`);
let lastSleep = 10;
$('#angle').onchange = e => { cfg.sensor_flag = (cfg.sensor_flag & ~1) | (e.target.checked ? 1 : 0); pushConfig(); };
$('#never').onchange = e => {
  if (e.target.checked) { lastSleep = cfg.sleep_light || lastSleep; cfg.sleep_light = 0; } else cfg.sleep_light = lastSleep;
  renderSettings(); pushConfig();
};
$('#sleep').oninput = e => { cfg.sleep_light = +e.target.value; sleepLabel(); pushConfig(350); };
$('#light').onchange = e => { cfg.light_mode = +e.target.value; pushConfig(); };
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
