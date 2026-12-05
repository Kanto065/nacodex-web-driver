// Model table, from the official NACODEX driver 2.0.8 (mouse_info_*.json + its id map).
// The mouse reports an id string (command F0 52); several models share USB product id 0x2255,
// so that string decides the model. Legacy product ids still map on their own.

const BASE_CONFIG = {
  light_mode: 0, report_rate: 3, dpi_index: 1, dpi_count: 6,
  dpi: [400, 800, 1200, 1600, 2400, 3200],
  scroll_flag: 0, lod_value: 1, sensor_flag: 0, key_respond: 8, sleep_light: 5,
  highspeed_mode: 0, wakeup_flag: 1, move_light_flag: 0,
};

// One entry per official config file: buttons on the mouse, DPI range, factory settings.
export const FAMILIES = {
  nj07:      { buttons: 6, dpiMax: 12800 },
  nj07mc:    { buttons: 6, dpiMax: 24000 },
  nj07mcpro: { buttons: 5, dpiMax: 24000 },
  nj07ultra: { buttons: 5, dpiMax: 42000 },
  nj08:      { buttons: 5, dpiMax: 12800 },
  nj08mc:    { buttons: 5, dpiMax: 24000 },
  nj08mcpro: { buttons: 5, dpiMax: 24000 },
  nj08ultra: { buttons: 5, dpiMax: 42000 },
  nj09:      { buttons: 6, dpiMin: 800, dpiMax: 8000,
               defaults: { report_rate: 1, dpi_index: 2, dpi: [800, 1600, 2400, 3200, 4000, 8000], sleep_light: 20 } },
  nj11:      { buttons: 5, dpiMax: 12800 },
  nj11mc:    { buttons: 5, dpiMax: 24000 },
  nj11ultra: { buttons: 5, dpiMax: 42000 },
};

// Models whose settings page shows lighting in the official driver.
const LIT = ['NJ08', 'NJ08 MC', 'NJ08 MC PRO', 'NJ08 V2', 'NJ08P SE', 'NJ08P V2 SE'];

const IDS = {
  '20260112173700-ARJ2-3311': ['NJ07 MC PRO', 'nj07mcpro'],
  '20260112173700-ARJ3-3311': ['NJ08 MC PRO', 'nj08mcpro'],
  '20260519103100-ARJ3-3311': ['NJ08 V2', 'nj08mcpro'],
  '20260519181800-ARJ2-3311': ['NJ07 V2', 'nj07mcpro'],
  '20260805000000-NJ08-S203': ['NJ08P SE', 'nj08'],
  '20260722000000-NJ08-S203': ['NJ08P SE', 'nj08'],
  '2026080500-NJ08OLED-S203': ['NJ08P V2 SE', 'nj08'],
  '2026072200-NJ08OLED-S203': ['NJ08P V2 SE', 'nj08'],
  '20251225102600-NJ07-3311': ['NJ07 MC', 'nj07mc'],
  '20251225102600-NJ08-3311': ['NJ08 MC', 'nj08mc'],
  '20260509113206-ARJ7-3950': ['NJ07 Ultra', 'nj07ultra'],
  '20260422100932-ARJ8-3950': ['NJ08 Ultra', 'nj08ultra'],
  '20251225102600-NJ07-S203': ['NJ07', 'nj07'],
  '20260414201800-NJ07-S203': ['NJ07', 'nj07'],
  '20251225190900-NJ08-S203': ['NJ08', 'nj08'],
  '20260319162100-349-3311': ['NJ11 MC', 'nj11mc'],
  '202607061450000-349-3950': ['NJ11 Ultra', 'nj11ultra'],
  '20260319162100-349-S203': ['NJ11', 'nj11'],
  '20260303100500-HS35-S202': ['NJ09', 'nj09'],
  '20260525154800-M9-S203': ['M9', 'nj11'],
  '20260525135000-M9-3311': ['M9 MC', 'nj11mc'],
  '20260602154700-M10-3311': ['M10 MC', 'nj11mc'],
  '20260529140800-M11-3311': ['M11', 'nj11mc'],
};

// Older firmware that answers with an empty id: the product id alone names the model.
const BY_PRODUCT = {
  8535: ['NJ07', 'nj07'], 8536: ['NJ08', 'nj08'], 8551: ['NJ07 MC', 'nj07mc'],
  8552: ['NJ08 MC', 'nj08mc'], 8567: ['NJ07 MC PRO', 'nj07mcpro'], 8568: ['NJ08 MC PRO', 'nj08mcpro'],
};

// USB ids. 0x2216 uses its own vendor ids; every other product id uses A8A4 (cable) / A8A5 (receiver).
const PRODUCTS = [8567, 8568, 8551, 8552, 8535, 8536, 8789, 8726];
const VIDS = { default: [0xa8a4, 0xa8a5], 8726: [0xa8a7, 0xa8a9] };
export const WIRED_VIDS = [0xa8a4, 0xa8a7];
export const FILTERS = PRODUCTS.flatMap(productId =>
  (VIDS[productId] || VIDS.default).map(vendorId => ({ vendorId, productId, usagePage: 0xff01, usage: 0x10 })));

export const MODEL_NAMES = [...new Set(Object.values(IDS).map(([n]) => n))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

// Drawings, traced from the official driver's renders (index.html symbols). Units: 282 wide, h tall.
// split: where the buttons end; channel: [left, right, bottom] of the strip between the buttons;
// wheel: [x, y, w, h]; sides: [forward, back] as [y, h]; dpi: [x, y, w, h] of a DPI button on top.
export const SHAPES = {
  nj08:    { symbol: 'nj08', clip: 'mbody', h: 544, cx: 143, split: 240, channel: [118, 162, 150], wheel: [123, 58, 34, 84], sides: [[166, 70], [250, 72]] },
  nj07:    { symbol: 'nj07', clip: 'clip-nj07', h: 553, cx: 146, split: 256, wheel: [128, 70, 36, 80], sides: [[178, 74], [266, 70]], dpi: [133, 184, 24, 54] },
  nj07pro: { symbol: 'nj07pro', clip: 'clip-nj07pro', h: 539, cx: 145, split: 208, wheel: [126, 52, 38, 90], sides: [[172, 74], [260, 70]] },
  nj08pro: { symbol: 'nj08pro', clip: 'clip-nj08pro', h: 530, cx: 146, split: 208, channel: [124, 168, 158], wheel: [127, 58, 38, 90], sides: [[165, 72], [253, 66]] },
};
// the same rule as the official driver: PRO renders by name, then NJ07 / NJ08, anything else gets the NJ07 picture
const shapeFor = name => name.includes('NJ07 MC PRO') ? 'nj07pro' : name.includes('NJ08 MC PRO') ? 'nj08pro'
  : name.includes('NJ08') ? 'nj08' : 'nj07';

function build(name, family, known) {
  const f = FAMILIES[family];
  return {
    name, family, known,
    buttons: f.buttons,
    dpiMin: f.dpiMin || 50, dpiMax: f.dpiMax,
    lighting: LIT.includes(name),
    shape: SHAPES[shapeFor(name)],
    defaults: structuredClone({ ...BASE_CONFIG, ...f.defaults }),
  };
}

// id: string from F0 52 (may be ''), productId: USB product id.
export function identify(id, productId) {
  const hit = IDS[(id || '').trim()] || BY_PRODUCT[productId];
  // Unknown id on a shared product id: the most cautious settings (5 buttons, 12800 DPI, no lighting).
  return hit ? build(hit[0], hit[1], true) : build(id ? `Unknown model` : 'NACODEX mouse', 'nj11', false);
}
