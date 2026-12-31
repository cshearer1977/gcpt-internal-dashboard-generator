// GEM-styled chart rendering for the GCPT internal dashboard.
// Every chart is drawn as one self-contained SVG figure (title, subtitle, legend,
// plot, source line and GEM logo), so what you see on screen is what downloads.
// Style rules follow the GEM data visualization style guide.

const HEAD = 'Plus Jakarta Sans';
const BODY = 'Barlow Semi Condensed';
const INK = '#3A4A50';
const GRID = '#CBCBCB';
const LOGO_URL = 'assets/gem-logo.svg';
const LOGO_RATIO = 1045.99 / 455.63;
// The GEM logo (the paths of the logo file in assets), drawn inline so its colour can follow the Logo colour option.
const LOGO_PATHS = ["M1000.44,312.82v-134.66c0-33.13-7.04-58.25-21.11-75.34-14.08-17.1-34.47-25.65-61.18-25.65-19.95,0-35.8,5.08-47.56,15.23-10.36,8.95-17.82,22.25-22.37,39.92-1.12,4.33-5.02,7.37-9.49,7.37h-.99c-4.45,0-8.34-3.02-9.47-7.32-4.59-17.37-12.22-30.61-22.88-39.71-12.11-10.33-28.15-15.5-48.09-15.5s-35.27,5.08-47.02,15.23c-10.36,8.95-17.82,22.25-22.37,39.92-1.12,4.33-5.02,7.37-9.49,7.37-5.43,0-9.83-4.4-9.83-9.83v-47.35h-106.19v55.04h39.93v230.31h76.41v-179.01c0-17.81,3.47-30.99,10.42-39.54,6.94-8.55,17.54-12.82,31.79-12.82s24.85,4.27,31.79,12.82c6.94,8.55,10.42,21.73,10.42,39.54v179.01h76.41v-179.01c0-17.81,3.47-30.99,10.42-39.54,6.95-8.55,17.54-12.82,31.79-12.82s24.85,4.27,31.79,12.82c6.95,8.55,10.42,21.73,10.42,39.54v179.01h119.86v-55.04h-43.44Z", "M248.41,324.75c-13.95-11.74-34.14-17.62-60.56-17.62h-98.55c-5.14,0-8.9-.91-11.29-2.75-2.39-1.83-3.58-4.59-3.58-8.26,0-4.03,1.19-6.88,3.58-8.53,2.38-1.65,6.14-2.48,11.29-2.48h40.74c38.17,0,68-8.62,89.47-25.88,21.47-17.25,32.21-45.43,32.21-77.74,0-25.5-6.27-46.42-18.72-62.82-5.35-9.26-3.88-18.07,4.47-26.42l50.87-50.87L248.23,1.29l-36.47,36.47c-13.5,13.5-19.41,27.58-17.71,42.24.39,3.41,1.23,6.89,2.46,10.43-1.69-.77-3.36-1.55-5.12-2.25-17.98-7.16-39.52-10.75-64.66-10.75-39.64,0-70.39,8.9-92.22,26.7C12.67,121.95,1.75,147.73,1.75,181.5c0,22.39,4.59,44.34,13.76,59.02,0,0,11.02,21.8,42.4,34.91v10.78c-17.62.37-31.02,4.04-40.19,11.01-9.18,6.98-13.76,17.07-13.76,30.28s4.95,23.67,14.87,30.28c9.91,6.61,25.33,9.91,46.25,9.91h108.46c6.24,0,10.92,1.1,14.04,3.3,3.11,2.2,4.68,5.88,4.68,11.01s-1.56,8.81-4.68,11.01c-3.12,2.2-7.8,3.3-14.04,3.3H4.5v56.71h170.13c30.46,0,53.86-6.52,70.2-19.55,16.33-13.03,24.5-32.03,24.5-56.98,0-22.76-6.98-40-20.92-51.76ZM77.73,173.24c0-13.21,4.04-22.93,12.11-29.18,8.07-6.24,20.37-9.36,36.89-9.36s28.35,3.12,36.61,9.36c8.26,6.25,12.39,15.97,12.39,29.18v15.97c0,13.21-4.13,26.35-12.39,32.59-8.26,6.24-20.47,9.36-36.61,9.36s-28.82-3.11-36.89-9.36c-8.08-6.24-12.11-19.38-12.11-32.59v-15.97Z", "M415.84,195.57c-15.21,0-27.54,12.33-27.54,27.54s12.33,27.54,27.54,27.54c.18,0,1.31.04,1.83.04h146.87c1.44-8.29,2.23-16.8,2.23-25.5,0-2.41-.07-4.81-.18-7.2-.04-.8-.11-1.59-.16-2.38-.1-1.58-.21-3.16-.36-4.73-.09-.94-.21-1.88-.32-2.81-.16-1.4-.33-2.8-.53-4.19-.14-1-.31-1.99-.47-2.98-.22-1.31-.45-2.62-.7-3.92-.2-1.02-.4-2.04-.62-3.05-.27-1.25-.56-2.5-.86-3.74-.25-1.02-.49-2.05-.77-3.06-.32-1.21-.67-2.41-1.03-3.61-.3-1.02-.59-2.04-.91-3.05-.37-1.18-.78-2.34-1.19-3.51-.34-1-.67-2.01-1.04-3-.69-1.87-1.42-3.71-2.19-5.54-.55-1.32-1.14-2.62-1.72-3.92-.39-.88-.78-1.76-1.19-2.63-.56-1.19-1.16-2.35-1.75-3.52-.42-.82-.82-1.64-1.25-2.45-.63-1.18-1.28-2.34-1.93-3.5-.43-.77-.87-1.53-1.32-2.29-.69-1.17-1.4-2.33-2.12-3.48-.44-.71-.9-1.41-1.35-2.11-.76-1.17-1.53-2.33-2.33-3.48-.44-.63-.89-1.26-1.34-1.89-.85-1.18-1.7-2.36-2.58-3.52-.38-.5-.78-.99-1.17-1.49-.98-1.25-1.96-2.5-2.97-3.72-1.62-1.95-3.3-3.84-5.02-5.7-.27-.29-.55-.57-.82-.86-1.47-1.56-2.96-3.09-4.49-4.59-.4-.39-.81-.77-1.21-1.15-1.44-1.38-2.91-2.72-4.41-4.04-.46-.41-.94-.81-1.41-1.22-1.48-1.27-2.98-2.51-4.51-3.72-.49-.39-.98-.78-1.48-1.16-1.57-1.22-3.18-2.4-4.81-3.55-.46-.33-.91-.66-1.37-.98-1.77-1.22-3.57-2.4-5.39-3.55-.33-.21-.66-.43-1-.64-6.64-4.11-13.63-7.71-20.91-10.74-.22-.09-.45-.18-.68-.27-2.15-.88-4.32-1.72-6.51-2.5-.53-.19-1.07-.36-1.61-.54-1.91-.66-3.83-1.28-5.78-1.86-.67-.2-1.34-.38-2.01-.57-1.84-.52-3.7-1.01-5.57-1.46-.73-.18-1.47-.34-2.2-.51-1.86-.42-3.73-.79-5.61-1.14-.74-.14-1.48-.27-2.22-.4-1.94-.33-3.89-.6-5.86-.85-.69-.09-1.37-.18-2.06-.26-2.13-.24-4.29-.42-6.45-.57-.52-.04-1.04-.09-1.57-.12-2.69-.16-5.39-.25-8.12-.26-.19,0-.38-.01-.57-.01-2.74,0-5.46.09-8.16.23-.08,0-.16.01-.23.02-2.01.11-4.01.26-6,.46-1.12.11-2.23.25-3.34.39-1.13.13-2.26.27-3.38.43-1.14.16-2.27.35-3.41.54-1.09.18-2.18.38-3.27.58-1.11.21-2.22.43-3.32.66-1.14.24-2.26.51-3.39.78-1.03.25-2.06.48-3.08.74-1.97.52-3.93,1.07-5.87,1.67-.95.29-1.89.62-2.83.93-1.15.38-2.31.76-3.45,1.17-.98.35-1.96.72-2.94,1.09-1.1.42-2.19.85-3.28,1.29-.95.39-1.89.78-2.83,1.18-1.15.5-2.29,1.02-3.42,1.55-.84.39-1.69.77-2.52,1.17-1.85.9-3.69,1.84-5.49,2.81-.67.36-1.32.75-1.99,1.12-1.24.69-2.47,1.39-3.69,2.12-.79.48-1.58.97-2.36,1.46-1.08.67-2.15,1.36-3.21,2.06-.77.51-1.55,1.03-2.31,1.55-1.1.75-2.18,1.53-3.25,2.31-.68.49-1.37.98-2.04,1.49-1.63,1.23-3.24,2.49-4.81,3.78-.03.03-.07.05-.1.08-2.01,1.65-3.96,3.36-5.88,5.11-.37.34-.72.7-1.09,1.04-1.49,1.39-2.95,2.79-4.38,4.24-.56.57-1.1,1.15-1.65,1.73-1.2,1.26-2.39,2.53-3.55,3.83-.6.68-1.19,1.36-1.78,2.05-1.07,1.25-2.12,2.51-3.15,3.79-.59.73-1.17,1.47-1.74,2.22-1,1.29-1.96,2.6-2.92,3.92-.55.76-1.09,1.52-1.63,2.29-.95,1.37-1.87,2.77-2.77,4.17-.48.75-.97,1.49-1.44,2.24-.96,1.55-1.87,3.13-2.78,4.72-.36.64-.74,1.26-1.09,1.9-2.47,4.5-4.71,9.14-6.71,13.9-.28.67-.53,1.35-.8,2.03-.69,1.71-1.36,3.43-1.99,5.17-.32.89-.61,1.8-.91,2.7-.52,1.55-1.04,3.11-1.51,4.69-.3.99-.57,1.99-.85,2.98-.42,1.52-.82,3.05-1.2,4.59-.25,1.04-.49,2.08-.72,3.13-.34,1.54-.65,3.09-.94,4.64-.2,1.05-.39,2.1-.56,3.16-.26,1.61-.49,3.23-.7,4.85-.13,1.02-.28,2.04-.39,3.07-.19,1.78-.33,3.58-.46,5.38-.06.88-.15,1.75-.2,2.64-.15,2.69-.23,5.4-.23,8.12h0c0,2.74.09,5.45.23,8.14.05.88.14,1.75.2,2.63.13,1.81.27,3.62.46,5.41.11,1.02.25,2.03.39,3.04.21,1.64.44,3.27.7,4.89.17,1.05.36,2.09.56,3.13.29,1.57.61,3.14.95,4.7.23,1.03.46,2.06.71,3.08.38,1.57.79,3.12,1.22,4.67.27.97.54,1.94.83,2.9.49,1.63,1.02,3.24,1.56,4.85.29.85.56,1.7.86,2.54.67,1.87,1.39,3.71,2.13,5.54.22.55.43,1.12.66,1.66,1.02,2.42,2.09,4.81,3.23,7.16.01.03.03.05.04.08,1.11,2.29,2.28,4.54,3.5,6.76.32.58.66,1.14.99,1.72.94,1.66,1.9,3.31,2.9,4.93.43.69.87,1.36,1.31,2.04.95,1.49,1.93,2.96,2.93,4.41.48.7.98,1.38,1.47,2.07,1.02,1.41,2.06,2.81,3.12,4.18.51.66,1.02,1.31,1.54,1.96,1.12,1.4,2.28,2.78,3.45,4.13.5.57.99,1.15,1.49,1.72,1.31,1.47,2.65,2.9,4.02,4.32.4.42.79.84,1.2,1.26,3.66,3.71,7.51,7.23,11.54,10.54,0,0,0,0,.01.01,23.54,19.31,53.14,31.49,85.51,33.27.04,0,.07,0,.11,0,2.7.15,5.42.23,8.16.23.19,0,.38-.01.58-.01,2.72-.01,5.42-.1,8.1-.26.51-.03,1.01-.08,1.51-.11,2.17-.15,4.33-.33,6.48-.57.68-.08,1.35-.17,2.02-.26,1.97-.25,3.94-.53,5.89-.85.72-.12,1.43-.25,2.15-.38,1.9-.35,3.79-.73,5.67-1.15.71-.16,1.42-.32,2.12-.49,1.89-.45,3.77-.94,5.63-1.47.65-.18,1.29-.36,1.93-.55,1.96-.58,3.91-1.21,5.84-1.87.51-.17,1.02-.34,1.53-.52,2.19-.78,4.35-1.6,6.5-2.48.22-.09.45-.17.68-.27,7.33-3.04,14.37-6.65,21.05-10.78.03-.02.06-.04.09-.06,2.14-1.32,4.24-2.71,6.3-4.13.26-.18.5-.36.76-.54,1.84-1.29,3.66-2.62,5.44-4,.33-.25.65-.51.97-.76,1.71-1.34,3.38-2.71,5.03-4.12.32-.28.64-.56.96-.83,1.65-1.44,3.26-2.91,4.84-4.42.27-.26.55-.52.82-.78,1.65-1.6,3.26-3.23,4.84-4.91.17-.18.34-.36.51-.54,1.74-1.86,3.43-3.76,5.07-5.71,3.33-3.97,6.44-8.13,9.35-12.43,5.31-7.85,9.85-16.24,13.6-25.06v-6.9h-84.43v5.34c0,3.92-1.6,8.47-4.81,13.63-3.2,5.17-8.37,9.62-15.5,13.36-7.13,3.74-16.92,5.61-29.39,5.61-19.24,0-33.31-5.43-42.21-16.3-5.85-7.13-9.73-17.04-11.74-29.62h-.04c-.03-.29-.05-.57-.08-.86-.57-5.58-1.02-10.9-1.37-15.99-1.78-25.74.24-59.06.24-59.06,1.18-18.4,5.48-32.25,12.99-41.41,8.9-10.86,22.98-16.3,42.21-16.3s33.31,5.44,42.21,16.3c7.02,8.58,12.29,18.27,12.78,37.84.03,1.17.19,4.98.21,7.09h-60.29Z"];
// Logo colours from GEM's brand palette; teal (GEM's blue) by default. One choice for every figure.
const LOGO_COLOURS = [['#016B83', 'Teal (blue)'], ['#004A63', 'Navy'], ['#002430', 'Midnight'], ['#FE4F2D', 'Orange']];
let logoColour = LOGO_COLOURS[0][0];
try { const saved = localStorage.getItem('gem-logo-colour'); if (LOGO_COLOURS.some(([c]) => c === saved)) logoColour = saved; } catch (e) { /* storage unavailable */ }
const renderedPanels = new Set();
function logoSvg(x, y, h, colour = logoColour) {
  return `<svg x="${r1(x)}" y="${r1(y)}" width="${r1(h * LOGO_RATIO)}" height="${h}" viewBox="0 0 1045.99 455.63"><g fill="${colour}">${LOGO_PATHS.map((d) => `<path d="${d}"/>`).join('')}</g></svg>`;
}
const FONT_FILES = [
  [BODY, '400', 'assets/fonts/barlow-semi-condensed-400.woff2'],
  [BODY, '600', 'assets/fonts/barlow-semi-condensed-600.woff2'],
  [HEAD, '400', 'assets/fonts/plus-jakarta-sans-400.woff2'],
  [HEAD, '700', 'assets/fonts/plus-jakarta-sans-700.woff2'],
];

// GEM categorical palette (colour-blind friendly): core five, then extended.
// Most regions (and statuses or changes) that can be compared at once: a full 3 × 3 grid.
export const MAX_REGIONS = 9;
// Source: GEM data visualization style guide, core (5) and extended (4) categorical palettes, then
// the GEM Color Guide's medium grey.
export const PALETTE = ['#016B83', '#FE4F2D', '#4A57A8', '#7F142A', '#65BD8B', '#099ED8', '#CA4A50', '#004F61', '#061F5F', '#6e8c91'];
// Fixed colours for categories that recur across views, so a category keeps its colour everywhere.
const SEMANTIC = {
  'Newly proposed': '#099ED8', 'Re-proposed': '#4A57A8', 'Permitted': '#65BD8B',
  'Started construction': '#016B83', 'Resumed construction': '#004F61', 'Started operating': '#061F5F',
  'Retired': '#FE4F2D', 'Cancelled': '#7F142A',
  // Statuses, for stacking several statuses in one region (Compare: Statuses).
  'Announced': '#099ED8', 'Pre-permit': '#4A57A8', 'Construction': '#016B83', 'Operating': '#061F5F',
  'Mothballed': '#6e8c91', 'Shelved': '#CA4A50',
  'subcritical': '#FE4F2D', 'supercritical': '#4A57A8', 'ultra-supercritical': '#016B83', 'IGCC': '#65BD8B', 'unknown': '#BECCCF',
  'Added': '#016B83', 'Net change': '#002430',
  'increased': '#016B83', 'decreased': '#FE4F2D', 'unchanged': '#6e8c91',
};
// GEM Color Guide, "Single hue-scales, for Operating Status": the fossil red ramp for the pipeline
// (darker = operating, then further along), greys for inactive capacity.
const STATUS_COLORS = {
  'Operating': '#5d0e1e', 'Construction': '#a93841', 'Permitted': '#CA4A50', 'Pre-permit': '#df8182', 'Announced': '#f6c9c6',
  'Mothballed': '#4c6267', 'Retired': '#6e8c91', 'Shelved': '#BECCCF', 'Cancelled': '#dce3e5',
  'Operating + Mothballed': '#5d0e1e', 'Active pipeline': '#a93841', 'Pre-construction': '#df8182', 'Shelved + Cancelled': '#BECCCF',
};
// GEM Color Guide, "Positive, Negative, Neutral" for additions and retirements of dirty projects:
// additions in the red ramp by stage, retirements and cancellations in the guide's greys,
// stalls in the neutral purple ramp.
const CHANGE_COLORS = {
  'Started operating': '#5d0e1e', 'Resumed operating': '#7F142A',
  'Started construction': '#a93841', 'Resumed construction': '#CA4A50', 'Construction (started or resumed)': '#a93841',
  'Proposal advanced': '#df8182', 'Permitted': '#df8182', 'Re-proposed': '#eaa5a3' /* between #df8182 and #f6c9c6, so it differs from Newly proposed */, 'Newly proposed': '#f6c9c6', 'Proposed (new or revived)': '#f6c9c6',
  'Retired': '#6e8c91', 'Cancelled': '#BECCCF', // GEM greys: retired darker, cancelled lighter
  'Mothballed': '#412e7a', 'Suspended construction': '#6c51bd', 'Shelved': '#9d88dd', 'Proposal moved back': '#cec3ee',
  'Shelved + Cancelled': '#9d88dd',
};
// Combustion technology (age profiles): the fossil red ramp by efficiency, darkest for the least
// efficient (subcritical); unknown and any other technology in greys.
const TECH_COLORS = { 'subcritical': '#5d0e1e', 'supercritical': '#a93841', 'ultra-supercritical': '#df8182', 'IGCC': '#f6c9c6', 'unknown': '#BECCCF' };
const SCHEMES = { statuses: STATUS_COLORS, changes: CHANGE_COLORS, tech: TECH_COLORS };
const SCHEME_FALLBACK = { tech: ['#6e8c91', '#4c6267', '#dce3e5'] };
const MARKER_COLORS = { phaseout: '#7F142A', netzero: '#4A57A8' };

// Lighter tint of a colour (for highlighting the latest period) and a readable text colour on it.
function darken(hex, amount = 0.35) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex));
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c * (1 - amount)).toString(16).padStart(2, '0')).join('')}`;
}
function lighten(hex, amount = 0.42) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex));
  if (!m) return hex;
  const n = parseInt(m[1], 16), mix = (c) => Math.round(c + (255 - c) * amount);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => mix(c).toString(16).padStart(2, '0')).join('')}`;
}
// Pale shades vanish as thin lines, so line charts use a deeper step for those categories. The guide
// has no step there, so these sit between two guide shades (marked "between"); Proposal moved back
// uses the guide's neutrals4b purple.
const LINE_COLORS = {
  statuses: { 'Announced': '#eaa5a3', 'Shelved': '#9aabaf', 'Cancelled': '#BECCCF', 'Shelved + Cancelled': '#9aabaf' }, // between, between, guide, between
  changes: { 'Newly proposed': '#eaa5a3', 'Proposed (new or revived)': '#eaa5a3', 'Re-proposed': '#e7928f', 'Proposal moved back': '#9780db' }, // between, between, between, guide
};
function textOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex));
  if (!m) return '#FFFFFF';
  const n = parseInt(m[1], 16), lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? '#3A4A50' : '#FFFFFF';
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = (n) => Math.round(n * 10) / 10;

let measureCtx;
function textWidth(text, size, weight = 400, family = BODY) {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  measureCtx.font = `${weight} ${size}px "${family}"`;
  return measureCtx.measureText(String(text)).width;
}
function wrapText(text, size, weight, family, maxWidth) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean), lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (line && textWidth(test, size, weight, family) > maxWidth) { lines.push(line); line = word; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
function truncate(text, size, weight, family, maxWidth) {
  let t = String(text);
  if (textWidth(t, size, weight, family) <= maxWidth) return t;
  while (t.length > 1 && textWidth(`${t}…`, size, weight, family) > maxWidth) t = t.slice(0, -1);
  return `${t}…`;
}

export function seriesColors(series, scheme) {
  const map = { ...SEMANTIC, ...(SCHEMES[scheme] || {}) };
  const taken = new Set(series.map((s) => map[s]).filter(Boolean));
  const free = (SCHEME_FALLBACK[scheme] || PALETTE).filter((c) => !taken.has(c));
  let k = 0;
  // Two series that share a scheme colour in one chart (Proposal advanced and Permitted, Newly
  // proposed and Proposed (new or revived)) would be indistinguishable: later ones get a darker shade.
  const used = new Set();
  return Object.fromEntries(series.map((s) => {
    let c = map[s] || free[k++ % free.length];
    for (let step = 1; used.has(c) && step < 4; step++) c = darken(map[s] || c, 0.16 * step);
    used.add(c);
    return [s, c];
  }));
}

function niceTicks(min, max, count = 5, integer = false) {
  if (!(max > min)) max = min + (integer ? 5 : 1);
  const raw = (max - min) / count, mag = 10 ** Math.floor(Math.log10(raw)), n = raw / mag;
  let step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  if (integer) step = Math.max(1, Math.round(step));
  const lo = Math.floor(min / step + 1e-9) * step, hi = Math.ceil(max / step - 1e-9) * step, ticks = [];
  for (let i = 0, v = lo; v <= hi + step * 1e-6; i++, v = lo + i * step) ticks.push(Number(v.toFixed(10)));
  return { ticks, step, lo, hi };
}
// GEM figures (Flourish) end the value axis at the data, not at the next round tick: the top
// gridline can sit just below the tallest bar. Only a gap of more than a sixth of a step is trimmed.
function trimDomain(ticks, step, lo, hi, dMin, dMax) {
  let tHi = hi, tLo = lo;
  if (dMax > 0 && hi - dMax > step / 6) tHi = Math.max(dMax * 1.02, ...ticks.filter((t) => t <= dMax));
  if (dMin < 0 && dMin - lo > step / 6) tLo = Math.min(dMin * 1.02, ...ticks.filter((t) => t >= dMin));
  return { tHi, tLo, shown: ticks.filter((t) => t <= tHi + 1e-9 && t >= tLo - 1e-9) };
}
// Enough decimals for the step itself (a 2.5 step needs one: 2.5, 5, 7.5, not 3, 5, 8).
const decimalsFor = (step) => [0, 1, 2, 3].find((k) => Math.abs(Math.round(step * 10 ** k) - step * 10 ** k) < 1e-6) ?? 3;
export function formatValue(v, decimals) {
  const n = Number(v) || 0;
  const d = decimals ?? (Math.abs(n) >= 100 ? 0 : 1);
  // A value that rounds to zero prints as "0", never "-0".
  if (Math.abs(n) < 0.5 * 10 ** -d) return new Intl.NumberFormat('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(0);
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(n);
}

// Choose which category labels to show along an axis so they never overlap.
function labelIndices(labels, slot, size = 16) {
  const n = labels.length;
  if (!n) return [];
  const widest = Math.max(...labels.map((l) => textWidth(l, size)));
  const step = Math.max(1, Math.ceil((widest + 14) / Math.max(slot, 1)));
  const keep = [];
  for (let i = 0; i < n; i += step) keep.push(i);
  if (keep.at(-1) !== n - 1) {
    if (n - 1 - keep.at(-1) < step) keep.pop();
    keep.push(n - 1);
  }
  return keep;
}

// Short units ride on the numbers ("50 GW", "40%"), as in GEM reports; longer ones ("units",
// "countries") keep a title above the axis instead.
function unitSuffix(spec) {
  const unit = String(spec.percent ? '%' : spec.unit || '');
  return unit === '%' || (unit && unit.length <= 3) ? unit : '';
}
// Words and units get a space ("50 GW"); symbols attach ("40%", "5×").
function withUnit(text, suffix) {
  const s = String(suffix ?? '').trim();
  return !s ? text : /^[A-Za-z0-9]/.test(s) ? `${text} ${s}` : `${text}${s}`;
}
// Value labels follow the prefix / suffix / decimals the user chose (click any value label);
// anything left blank stays automatic. A chosen suffix also replaces the unit on the axis.
function labelFormatter(spec) {
  const f = spec.valueFormat || {};
  // A figure can ask for fixed decimals (emissions intensity to the hundredth: 0.90, 0.88); a choice
  // made on a value label still wins.
  const own = f.decimals !== '' && f.decimals != null;
  const dec = own ? Number(f.decimals) : spec.integer ? 0 : spec.valueDecimals ?? null;
  return (v, autoSuffix = '') => {
    const fixed = own || spec.valueDecimals != null;
    const num = fixed ? new Intl.NumberFormat('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(Number(v) || 0)
      : spec.percent ? String(Math.round(v)) : formatValue(v, dec ?? undefined);
    return `${f.prefix || ''}${withUnit(num, f.suffix ? f.suffix : autoSuffix)}`;
  };
}
function axisSuffix(spec) { return spec.valueFormat?.suffix ? spec.valueFormat.suffix.trim() : unitSuffix(spec); }
// Which points carry a value label: 'auto' (the default rules), 'all', 'latest', 'ends'
// (first and last) or 'minmax'. `vals` gives the value at each index, used for min and max.
function pickIndices(which, vals) {
  const n = vals.length;
  if (!n) return new Set();
  if (which === 'all') return new Set(vals.keys());
  if (which === 'latest') return new Set([n - 1]);
  if (which === 'minmax') {
    let lo = 0, hi = 0;
    vals.forEach((v, i) => { if (v < vals[lo]) lo = i; if (v > vals[hi]) hi = i; });
    return new Set([lo, hi]);
  }
  return new Set([0, n - 1]);
}
const xEdit = (spec, labels, idx, xAt, yy) => (spec._editable ? idx.map((i) => { const t = spec.xLabels?.[labels[i]] ?? labels[i], w = textWidth(t, 16) + 10; return `<rect class="xlabel-edit" data-field="xlabel" data-label="${esc(labels[i])}" x="${r1(xAt(i) - w / 2)}" y="${yy - 18}" width="${r1(w)}" height="24"><title>Click to rename</title></rect>`; }).join('') : '');
const xShown = (spec, labels) => labels.map((l) => spec.xLabels?.[l] ?? l);
// A panel heading (grid panels, periods, Increased/Decreased) that can be renamed by clicking it on
// screen; the new text is kept with the x-axis label overrides under "heading:<text>", so a heading
// and an axis label with the same text are renamed separately.
function panelHead(spec, key, x, y, size = 16, full = key, maxW = 0) {
  const shown = spec.xLabels?.[`heading:${key}`] ?? full, t = maxW ? truncate(shown, size, 700, HEAD, maxW) : shown;
  return `<text class="t-label" x="${r1(x)}" y="${r1(y)}" style="font-family:'${HEAD}',sans-serif;font-size:${size}px;font-weight:700">${esc(t)}</text>`
    + (spec._editable ? `<rect class="xlabel-edit" data-field="xlabel" data-heading="1" data-label="${esc(`heading:${key}`)}" data-default="${esc(key)}" x="${r1(x - 4)}" y="${r1(y - size - 2)}" width="${r1(textWidth(t, size, 700, HEAD) + 8)}" height="${size + 10}"><title>Click to rename</title></rect>` : '');
}
// Click targets for hiding an axis (screen only).
function axisHit(spec, axis, x, y, w, h) {
  return spec._editable && w > 0 ? `<rect class="axis-toggle" data-axis="${axis}" x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"><title>Click to hide the ${axis}-axis</title></rect>` : '';
}

function yAxis(x0, plotLeft, plotRight, y, ticks, decimals, suffix = '') {
  return ticks.map((t) => {
    const yy = r1(y(t));
    const cls = t === 0 ? 'axis-zero' : 'grid';
    return `<line class="${cls}" x1="${plotLeft}" x2="${plotRight}" y1="${yy}" y2="${yy}"/><text class="t-axis" x="${plotLeft - 8}" y="${yy + 5}" text-anchor="end">${esc(withUnit(formatValue(t, Math.min(decimals, decimalsFor(t))), suffix))}</text>`;
  }).join('');
}

// ---------- plot types ----------
// Each plot returns { height, svg, hover } where hover describes the interaction regions.

// Paris Agreement marker: a dashed line at 2015 (or H2 2015) with a label above the plot.
function parisMark(spec, labels, xAt, top, h) {
  if (!spec.paris) return '';
  const i = labels.findIndex((l) => l === '2015' || l === 'H2 2015');
  if (i < 0) return '';
  const px = r1(xAt(i));
  return `<line x1="${px}" x2="${px}" y1="${top}" y2="${top + h}" stroke="#3A4A50" stroke-width="1.5" stroke-dasharray="4 4"/>`
    + `<text class="t-annot" x="${px}" y="${top - 8}" text-anchor="middle" style="font-family:'${BODY}',sans-serif;font-size:14px;font-weight:700;fill:#3A4A50">Paris Agreement</text>`;
}

// A reference line's value for one row: hiding a category it counts (refLine.exclude) takes that
// category out of the line too, so the line stays comparable with the stack shown.
function refValue(spec, r) {
  const shown = spec.activeSeries || spec.series || [];
  return (Number(r.ref) || 0) - (spec.refLine?.exclude || []).filter((s) => !shown.includes(s)).reduce((t, s) => t + (Number(r.values?.[s]) || 0), 0);
}

function linePlot(spec, x0, y0, w) {
  const { rows, colors, unit } = spec;
  const series = spec.activeSeries || spec.series, name = (s) => spec.seriesLabels?.[s] ?? s;
  const n = rows.length, h = spec.plotHeight || 340;
  // Stacked area: each series sits on the ones before it (cum[i][k] is the top of series k at row i).
  const stackedArea = spec.area === 'stacked' && series.length > 1;
  const cum = stackedArea ? rows.map((r) => { let t = 0; return series.map((s) => (t += Number(r.values[s]) || 0)); }) : null;
  // Reference line (e.g. "If only plant plans count"): a dashed line from each row's ref value.
  const ref = spec.refLine && !spec.refOff && rows.some((r) => r.ref != null) ? spec.refLine : null, REF = '\u0000ref';
  const refOf = (r) => refValue(spec, r);
  const refLast = ref ? refOf(rows.at(-1) || {}) : 0;
  const vals = [...(stackedArea ? cum.map((c) => c.at(-1)) : rows.flatMap((r) => series.map((s) => Number(r.values[s]) || 0))), ...(ref ? rows.map(refOf) : [])];
  const [dMin, dMax] = spec.yDomain || [Math.min(0, ...vals), Math.max(0, ...vals)];
  const { ticks, step, lo, hi } = niceTicks(dMin, dMax, spec.tickCount || 5, spec.integer);
  const decimals = spec.integer ? 0 : decimalsFor(step), suffix = axisSuffix(spec), fmtLabel = labelFormatter(spec);
  const yOff = spec.axisPrefs?.y === 'hide', xOff = spec.axisPrefs?.x === 'hide';
  const topOf = (i, s) => (stackedArea ? cum[i][series.indexOf(s)] : Number(rows[i].values[s]) || 0);
  const axisW = yOff ? 0 : Math.max(...ticks.map((t) => textWidth(withUnit(formatValue(t, Math.min(decimals, decimalsFor(t))), suffix), 16))) + 12;
  // Gaps (spec.gaps): a missing value breaks the line instead of dropping it to zero, and the end
  // label sits at the series' last value.
  const has = (i, s) => !spec.gaps || Number.isFinite(rows[i]?.values?.[s]);
  const lastIdx = (s) => { if (!spec.gaps) return n - 1; for (let i = n - 1; i >= 0; i--) if (has(i, s)) return i; return n - 1; };
  const last = (s) => Number(rows[lastIdx(s)]?.values[s]) || 0;
  // Where a series' end label points: its line end, or the middle of its band in a stacked area.
  const endY = (s) => { if (!stackedArea || !n) return last(s); const k = series.indexOf(s), c = cum[n - 1]; return ((k ? c[k - 1] : 0) + c[k]) / 2; };
  const direct = series.length > 1 && series.length <= 6;
  // In a stacked area a series that is zero throughout has no band: it gets no line, dot or end label.
  const drawn = stackedArea ? series.filter((s) => rows.some((r) => Number(r.values[s]))) : series;
  const endText = (s) => fmtLabel(last(s), unit);
  // End labels: 16px, or smaller where a chart asks (endLabelSize) so busy panels stay readable.
  const ls = spec.endLabelSize || 16, lgap = ls + 3, lstyle = ls !== 16 ? ` style="font-size:${ls}px"` : '';
  const endW = direct
    ? Math.max(...series.map((s) => textWidth(name(s), ls, 600)), ref ? textWidth(name(ref.label), ls, 600) : 0) + 30
    : series.length === 1 ? textWidth(endText(series[0]), 16, 600) + 16 : 12;
  // Without a y-axis, leave room so the first x label stays inside the margin.
  const padL = yOff && !xOff && rows.length ? Math.ceil(textWidth(String(rows[0].label), 16) / 2) : 0;
  const top = y0 + 30, left = x0 + axisW + padL, pw = Math.max(80, w - axisW - padL - endW);
  const x = (i) => r1(n === 1 ? left + pw / 2 : left + (i * pw) / (n - 1));
  const trimmed = trimDomain(ticks, step, lo, hi, dMin, dMax);
  const y = (v) => top + ((trimmed.tHi - v) / (trimmed.tHi - trimmed.tLo)) * h;
  const slot = n > 1 ? pw / (n - 1) : pw;
  let svg = spec.hideYTitle || suffix || yOff ? '' : `<text class="t-axis-title" x="${x0}" y="${y0 + 16}">${esc(spec.yTitle || unit)}</text>`;
  if (!yOff) svg += yAxis(x0, left, left + pw, y, trimmed.shown, decimals, suffix) + axisHit(spec, 'y', x0, top - 12, axisW - 6, h + 24);
  if (!yOff && lo !== 0 && hi !== 0 && !ticks.includes(0)) svg += `<line class="axis-zero" x1="${left}" x2="${left + pw}" y1="${r1(y(0))}" y2="${r1(y(0))}"/>`;
  const labels = rows.map((r) => String(r.label));
  if (!xOff) svg += (() => { const shownL = xShown(spec, labels), idx = labelIndices(shownL, slot); return idx.map((i) => xLabel(x(i), top + h + 26, shownL[i], x0, x0 + w)).join('') + xEdit(spec, labels, idx, x, top + h + 26); })() + axisHit(spec, 'x', left - 12, top + h + 8, pw + 24, 26);
  if (spec.partialLatest && n > 1) svg += `<rect x="${r1(x(n - 1) - slot / 2)}" y="${top}" width="${r1(slot / 2 + 6)}" height="${h}" fill="#dce3e5" fill-opacity=".6"/>`;
  // Area: filled to the axis (one series), stacked bands, or light fills under each line.
  if (spec.area && n > 1) {
    const base = r1(y(Math.max(lo, Math.min(0, hi))));
    series.forEach((s, k) => {
      const topPts = rows.map((r, i) => `${x(i)},${r1(y(topOf(i, s)))}`);
      const bottom = stackedArea && k ? rows.map((r, i) => `${x(i)},${r1(y(cum[i][k - 1]))}`).reverse() : [`${x(n - 1)},${base}`, `${x(0)},${base}`];
      svg += `<polygon fill="${colors[s]}" fill-opacity="${spec.area === 'overlap' && series.length > 1 ? 0.18 : 0.82}" points="${[...topPts, ...bottom].join(' ')}"/>`;
    });
  }
  svg += parisMark(spec, labels, x, top, h);
  drawn.forEach((s) => {
    const stroke = String(colors[s]).replace('hatch:', ''), sw = series.length === 1 ? 3 : 2.5;
    // One polyline per unbroken run; a lone point between gaps gets a dot.
    const runs = [];
    // A hatched row (e.g. permits known only by year) is a hollow point off the line: the line runs past it.
    rows.forEach((r, i) => { if (r?.hatched && has(i, s)) return; if (!has(i, s)) { runs.push([]); return; } if (!runs.length) runs.push([]); runs.at(-1).push(i); });
    runs.filter((run) => run.length).forEach((run) => {
      if (run.length === 1 && n > 1) { svg += `<circle cx="${x(run[0])}" cy="${r1(y(topOf(run[0], s)))}" r="3" fill="${stroke}"/>`; return; }
      svg += `<polyline fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" points="${run.map((i) => `${x(i)},${r1(y(topOf(i, s)))}`).join(' ')}"/>`;
    });
    // Hollow points (spec.hollow[s] = row indexes): values to read with care, e.g. partial coverage.
    (spec.hollow?.[s] || []).filter((i) => has(i, s) && i < n).forEach((i) => { svg += `<circle cx="${x(i)}" cy="${r1(y(topOf(i, s)))}" r="4.5" fill="#fff" stroke="${stroke}" stroke-width="2"/>`; });
  });
  if (spec.highlightLatest && n > 1) drawn.forEach((s) => { svg += `<circle cx="${x(n - 1)}" cy="${r1(y(topOf(n - 1, s)))}" r="7" fill="${series.length === 1 && !spec.inPanel && !spec.highlightKeepsColour ? '#FE4F2D' : String(colors[s]).replace('hatch:', '')}" stroke="#fff" stroke-width="2"/>`; });
  if (ref && n > 1) svg += `<polyline fill="none" stroke="${String(ref.color).replace('hatch:', '')}" stroke-width="2" stroke-dasharray="6 4" points="${rows.map((r, i) => `${x(i)},${r1(y(refOf(r)))}`).join(' ')}"/>`;
  // Year markers (a coal phaseout pledge, a net-zero target), as on column charts: dashed lines
  // with their labels at the top, drawn over the lines so they stay readable.
  (spec.markers || []).forEach((m) => {
    const i = labels.indexOf(String(m.year));
    if (i < 0) return;
    const c = m.color || MARKER_COLORS[m.kind] || INK, mx = x(i), label = `${m.label} ${m.year}`, flip = mx + 6 + textWidth(label, 16, 600) > left + pw;
    const ly = top + 16 + (m.kind === 'netzero' ? 20 : 0);
    svg += `<line x1="${mx}" x2="${mx}" y1="${top}" y2="${top + h}" stroke="${c}" stroke-width="1.5" stroke-dasharray="5 4"/><text class="t-label" x="${flip ? mx - 6 : mx + 6}" y="${ly}" text-anchor="${flip ? 'end' : 'start'}" fill="${c}" style="fill:${c}">${esc(label)}</text>`;
  });
  if (n === 1) drawn.forEach((s) => { svg += `<circle cx="${x(0)}" cy="${r1(y(last(s)))}" r="4" fill="${colors[s]}"/>`; });
  if (series.length === 1 && drawn.length && n) {
    const s = drawn[0], yy = r1(y(last(s))), xe = x(lastIdx(s)), open = (spec.hollow?.[s] || []).includes(lastIdx(s)); // a hollow latest point (e.g. provisional) stays hollow
    svg += `<circle cx="${xe}" cy="${yy}" r="4.5" fill="${open ? '#fff' : colors[s]}" stroke="${open ? colors[s] : '#fff'}" stroke-width="${open ? 2 : 1.5}"/><text class="t-label" data-v="1" x="${xe + 10}" y="${yy + 5}">${esc(endText(s))}</text>`;
  } else if (direct && n && (drawn.length || ref)) {
    // Direct labels at line ends, nudged apart so they never collide.
    const items = [...drawn.map((s) => ({ s, y: y(endY(s)) })), ...(ref ? [{ s: REF, y: y(refLast) }] : [])].sort((a, b) => a.y - b.y);
    const ink = (s) => String(s === REF ? ref.color : colors[s]).replace('hatch:', ''), nameOf = (s) => name(s === REF ? ref.label : s);
    for (let i = 1; i < items.length; i++) items[i].y = Math.max(items[i].y, items[i - 1].y + lgap);
    const overflow = items.at(-1).y - (top + h);
    if (overflow > 0) items.forEach((it) => { it.y -= overflow; });
    for (let i = items.length - 2; i >= 0; i--) items[i].y = Math.min(items[i].y, items[i + 1].y - lgap);
    items.forEach(({ s, y: ly }) => {
      const ex = x(s === REF ? n - 1 : lastIdx(s)), ey = r1(y(s === REF ? refLast : endY(s)));
      const open = s !== REF && (spec.hollow?.[s] || []).includes(lastIdx(s));
      svg += `<circle cx="${ex}" cy="${ey}" r="4" fill="${open ? '#fff' : ink(s)}"${open ? ` stroke="${ink(s)}" stroke-width="2"` : ''}/><path d="M${ex + 6},${ey} L${ex + 12},${r1(ly)} L${ex + 18},${r1(ly)}" fill="none" stroke="${ink(s)}" stroke-width="1.5"/><text class="t-label" x="${ex + 22}" y="${r1(ly) + Math.round(ls * 0.31)}" fill="${INK}"${lstyle}>${esc(nameOf(s))}</text>`;
    });
  }
  // Value labels on the chosen points (first and last by default). A single line already shows its
  // latest value at the end, so that point isn't labelled twice.
  if (spec.showValues && n > 1 && !stackedArea) series.forEach((s) => {
    // A single line gets the same large style as its end label; several lines keep small labels.
    const one = series.length === 1;
    const vals = rows.map((r) => Number(r.values[s]) || 0);
    pickIndices(spec.valueWhich, vals).forEach((i) => {
      if (one && i === lastIdx(s)) return;
      if (!has(i, s)) return;
      const v = vals[i], py = r1(y(v)), anchor = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle', tx = i === 0 ? x(i) + 6 : i === n - 1 ? x(i) - 6 : x(i);
      svg += `<circle cx="${x(i)}" cy="${py}" r="${one ? 4.5 : 3.5}" fill="${colors[s]}"${one ? ' stroke="#fff" stroke-width="1.5"' : ''}/><text class="${one ? 't-label' : 't-value'}" data-v="1" x="${tx}" y="${r1(py - (one ? 10 : 8))}" text-anchor="${anchor}">${esc(fmtLabel(v, one ? unit : yOff ? suffix : ''))}</text>`;
    });
  });
  const hover = {
    // Hover zones stay inside the plot so the axes remain clickable.
    regions: rows.map((_, i) => { const a = Math.max(left, x(i) - slot / 2), b = Math.min(left + pw, x(i) + slot / 2); return { x: a, y: top, w: Math.max(b - a, 1), h }; }),
    guide: (i) => ({ x: x(i), y1: top, y2: top + h }),
    dots: (i) => drawn.map((s) => ({ x: x(i), y: y(topOf(i, s)), color: colors[s] })),
  };
  return { height: 30 + h + 36, svg, hover };
}

function columnPlot(spec, x0, y0, w) {
  const { unit, colors, kind } = spec;
  // Overlay series (net change) are drawn as lines over the bars rather than as bars.
  const overlay = spec.overlaySeries || [];
  const stackSeries = (spec.activeSeries || spec.series || []).filter((s) => !overlay.includes(s));
  const overlayShown = overlay.filter((s) => (spec.activeSeries || spec.series || []).includes(s));
  let rows = spec.rows;
  // Shares: each period's shown series as a percentage of total magnitude (so negative
  // changes such as retirements remain represented, and hiding one category re-scales).
  if (spec.percent) rows = rows.map((r) => {
    const total = stackSeries.reduce((t, s) => t + Math.abs(Number(r.values[s]) || 0), 0);
    return { ...r, values: Object.fromEntries(stackSeries.map((s) => [s, total ? (Math.abs(Number(r.values[s]) || 0) / total) * 100 : 0])) };
  });
  const n = rows.length, h = spec.plotHeight || 340;
  // Highlight latest lightens the last period's bars, except where a lighter tint already means
  // something (retirements in region panels): there a grey band sits behind the period instead.
  const bandHighlight = !!(spec.partialLatest && (spec.measureOf || (spec.panels && spec.colorScheme)));
  const POP = '#FE4F2D', oneSeries = kind === 'bar' || (kind !== 'mixed' && stackSeries.length === 1);
  const shade = (i, color) => {
    if (spec.partialLatest && !bandHighlight && i === n - 1) return lighten(color);
    if (spec.highlightLatest && n > 1) {
      // One series on its own: the latest period pops in orange. In panels, each panel has its own
      // colour, so a swapped-in colour would differ from panel to panel; there the earlier periods
      // fade instead and the latest keeps the panel's colour.
      if (oneSeries && !spec.inPanel && !spec.highlightKeepsColour) return i === n - 1 ? (String(color).toUpperCase() === POP ? '#002430' : POP) : color;
      return i === n - 1 ? color : lighten(color, 0.6);
    }
    return color;
  };
  let vals;
  // Added / Retired / Net change hidden from the legend, or not chosen in the page's Show checks.
  const off = new Set([...(spec.hiddenMeasures || []), ...(spec.measuresShown ? ['Added', 'Retired', 'Net change'].filter((m) => !spec.measuresShown.includes(m)) : [])]);
  if (kind === 'mixed') vals = rows.flatMap((r) => [off.has('Added') ? 0 : Number(r.added) || 0, off.has('Retired') ? 0 : Number(r.retired) || 0, off.has('Net change') ? 0 : Number(r.net) || 0]);
  else if (kind === 'stacked-v') vals = rows.flatMap((r) => {
    let pos = 0, neg = 0;
    stackSeries.forEach((s) => { const v = Number(r.values[s]) || 0; if (v >= 0) pos += v; else neg += v; });
    return [pos, neg];
  });
  else if (kind === 'grouped') vals = rows.flatMap((r) => stackSeries.map((s) => Number(r.values[s]) || 0));
  else vals = rows.map((r) => (spec.signed ? Number(r.value) || 0 : Math.abs(Number(r.value) || 0)));
  if (overlayShown.length) vals = vals.concat(rows.flatMap((r) => overlayShown.map((s) => Number(r.values[s]) || 0)));
  const [dMin, dMax] = spec.yDomain || [Math.min(0, ...vals), Math.max(0, ...vals)];
  const { ticks, step, lo, hi } = niceTicks(dMin, dMax, spec.tickCount || 5, spec.integer);
  const decimals = spec.integer ? 0 : decimalsFor(step), suffix = axisSuffix(spec), fmtLabel = labelFormatter(spec);
  const barValue = (r) => (spec.signed ? Number(r.value) || 0 : Math.abs(Number(r.value) || 0));
  const totalOf = (r) => stackSeries.reduce((t, s) => t + (Number(r.values[s]) || 0), 0);
  const fmtValue = (v, withSuffix) => fmtLabel(v, spec.percent ? '%' : withSuffix ? suffix : '');
  const widths = (b) => { const bwx = Math.min(spec.maxBarWidth || 64, Math.max(2, b * (b > 14 ? 0.78 : 0.84))), kk = Math.max(stackSeries.length, 1); return { bwx, subx: Math.min(b * 0.84, Math.max(bwx, 22 * kk)) / kk }; };
  // With values on, the axis is dropped when every bar can carry its own label (with its unit);
  // Shares always drop it. Otherwise the axis stays and only the latest period is labelled.
  // Stacks with segments on both sides of zero get two totals: one above, one below.
  const sides = (r) => stackSeries.reduce(([p, q], s) => { const v = Number(r.values[s]) || 0; return v >= 0 ? [p + v, q] : [p, q + v]; }, [0, 0]);
  const segments = kind === 'stacked-v' && !spec.percent && (spec.stackLabels === 'segments' || spec.stackLabels === 'shares');
  const segShares = segments && spec.stackLabels === 'shares'; // each segment as a share of its column
  const segmentDisplay = (r, s) => { const v = Number(r.values[s]) || 0; if (!segShares) return v;
    const total = stackSeries.reduce((t, x) => t + Math.abs(Number(r.values[x]) || 0), 0); return total ? (Math.abs(v) / total) * 100 : 0; };
  // Added and retired (and the net change when both bars are hidden) carry the labels of a mixed chart.
  const mixedItems = (r) => (off.has('Added') && off.has('Retired') ? (off.has('Net change') ? [] : [{ measure: 'Net change', value: Number(r.net) || 0 }])
    : [...(off.has('Added') ? [] : [{ measure: 'Added', value: Number(r.added) || 0 }]), ...(off.has('Retired') ? [] : [{ measure: 'Retired', value: Number(r.retired) || 0 }])]);
  const mixedVals = (r) => mixedItems(r).map((d) => d.value);
  const labelled = () => (kind === 'mixed' ? rows.flatMap(mixedVals) : kind === 'grouped' || segments ? rows.flatMap((r) => stackSeries.map((s) => segmentDisplay(r, s)))
    : kind === 'bar' ? rows.map(barValue) : rows.flatMap((r) => sides(r).filter((v, k) => v !== 0 || k === 0)));
  const which = spec.valueWhich || 'auto';
  let autoOff = false;
  if (spec.showValues && (which === 'auto' || which === 'all')) {
    if (spec.percent) autoOff = true;
    else {
      const band0 = Math.max(80, w - 16) / Math.max(n, 1), { subx } = widths(band0);
      const room = kind === 'grouped' ? subx : segments ? widths(band0).bwx - 4 : band0 - 2;
      autoOff = Math.max(0, ...labelled().map((v) => textWidth(segShares ? `${Math.round(v)}%` : fmtValue(v, true), 13, 600))) <= room;
    }
  }
  // A click on an axis overrides the automatic choice for this view.
  const yPref = spec.axisPrefs?.y, xOff = spec.axisPrefs?.x === 'hide';
  const axisOff = yPref === 'hide' || (yPref !== 'show' && autoOff);
  const axisW = axisOff ? 0 : Math.max(...ticks.map((t) => textWidth(withUnit(formatValue(t, Math.min(decimals, decimalsFor(t))), suffix), 16))) + 12;
  const top = y0 + 30 + (spec.topPad || 0), left = x0 + axisW, pw = Math.max(80, w - axisW - 8);
  // Fill the panel (Options): with few periods, bars widen to use the room instead of a thin column.
  const band = pw / Math.max(n, 1), bw = spec.barFill === 'fill' ? band * 0.62 : widths(band).bwx;
  const cx = (i) => left + band * (i + 0.5);
  // With no value axis there are no ticks to round to, so the bars use the full height (labels
  // that would leave the plot get headroom below).
  const tight = axisOff && (!spec.yDomain || spec._grown);
  const trimmed = trimDomain(ticks, step, lo, hi, dMin, dMax);
  const yHi = tight ? Math.max(spec.yDomain ? spec.yDomain[1] : dMax, 1e-9) : trimmed.tHi, yLo = tight ? Math.min(spec.yDomain ? spec.yDomain[0] : dMin, 0) : trimmed.tLo;
  const y = (v) => top + ((yHi - v) / (yHi - yLo)) * h;
  const bars = []; // drawn bars, so value labels can clear their neighbours
  const rect = (i, v0, v1, color, xc = cx(i), ww = bw) => {
    const a = y(v0), b = y(v1), yy = Math.min(a, b), hh = Math.abs(a - b);
    if (hh > 0) bars.push({ x1: xc - ww / 2, x2: xc + ww / 2, top: yy, bottom: yy + hh });
    // A row marked hatched (e.g. permits known only by year) draws its bars hatched in their colour.
    const fill = rows[i]?.hatched && /^#[0-9a-fA-F]{6}$/.test(String(color)) ? `hatch:${color}` : color;
    return hh > 0 ? `<rect x="${r1(xc - ww / 2)}" y="${r1(yy)}" width="${r1(ww)}" height="${r1(Math.max(hh, 0.5))}" fill="${fill}"/>` : '';
  };
  const k = Math.max(stackSeries.length, 1), groupW = spec.barFill === 'fill' ? band * 0.86 : Math.min(band * 0.84, Math.max(bw, 22 * k)), sub = groupW / k;
  // A thin white rule between stacked segments, so neighbouring shades stay distinct.
  const sepH = (i, v) => `<line class="seg-sep" x1="${r1(cx(i) - bw / 2)}" x2="${r1(cx(i) + bw / 2)}" y1="${r1(y(v))}" y2="${r1(y(v))}" stroke="#fff" stroke-width="1.5"/>`;
  let svg = spec.hideYTitle || suffix || axisOff ? '' : `<text class="t-axis-title" x="${x0}" y="${y0 + 16}">${esc(spec.yTitle || unit)}</text>`;
  if (!axisOff) svg += yAxis(x0, left, left + pw, y, trimmed.shown, decimals, suffix) + axisHit(spec, 'y', x0, top - 12, axisW - 6, h + 24);
  (spec.markers || []).forEach((m) => {
    const i = rows.findIndex((r) => String(r.label) === String(m.year));
    if (i < 0) return;
    const c = m.color || MARKER_COLORS[m.kind] || INK, mx = r1(cx(i));
    const label = `${m.label} ${m.year}`, lw = textWidth(label, 16, 600);
    const flip = mx + 6 + lw > left + pw;
    // Labels sit in the empty part of the plot: the top normally, the bottom when bars hang below zero.
    const ly = hi <= 0 ? top + h - 8 - (m.kind === 'netzero' ? 20 : 0) : top + 16 + (m.kind === 'netzero' ? 20 : 0);
    svg += `<line x1="${mx}" x2="${mx}" y1="${top}" y2="${top + h}" stroke="${c}" stroke-width="1.5" stroke-dasharray="5 4"/><text class="t-label" x="${flip ? mx - 6 : mx + 6}" y="${ly}" text-anchor="${flip ? 'end' : 'start'}" fill="${c}" style="fill:${c}">${esc(label)}</text>`;
  });
  if (bandHighlight && n) svg += `<rect x="${r1(left + band * (n - 1))}" y="${top}" width="${r1(band)}" height="${h}" fill="#dce3e5" fill-opacity=".6"/>`;
  rows.forEach((r, i) => {
    if (kind === 'mixed') svg += (off.has('Added') ? '' : rect(i, 0, Number(r.added) || 0, shade(i, colors.Added))) + (off.has('Retired') ? '' : rect(i, 0, Number(r.retired) || 0, shade(i, colors.Retired)));
    else if (kind === 'stacked-v') {
      // Positive values stack upward from zero and negative values downward.
      let pos = 0, neg = 0;
      stackSeries.forEach((s) => {
        const v = Number(r.values[s]) || 0;
        if (v >= 0) { svg += rect(i, pos, pos + v, shade(i, colors[s])) + (pos > 0 && v > 0 ? sepH(i, pos) : ''); pos += v; } else { svg += rect(i, neg, neg + v, shade(i, colors[s])) + (neg < 0 ? sepH(i, neg) : ''); neg += v; }
      });
    } else if (kind === 'grouped') {
      stackSeries.forEach((s, j) => { svg += rect(i, 0, Number(r.values[s]) || 0, shade(i, colors[s]), cx(i) - groupW / 2 + sub * (j + 0.5), Math.max(1, sub * (k > 1 ? 0.86 : 1))); });
    } else svg += rect(i, 0, barValue(r), shade(i, spec.barColor || colors.value || PALETTE[0]));
  });
  if (kind === 'mixed' && !off.has('Net change')) {
    const pts = rows.map((r, i) => `${r1(cx(i))},${r1(y(Number(r.net) || 0))}`).join(' ');
    svg += `<polyline fill="none" stroke="${colors['Net change']}" stroke-width="2.5" stroke-linejoin="round" points="${pts}"/>`;
    if (n <= 40) svg += rows.map((r, i) => `<circle cx="${r1(cx(i))}" cy="${r1(y(Number(r.net) || 0))}" r="3" fill="${colors['Net change']}"/>`).join('');
  }
  overlayShown.forEach((s) => {
    const pts = rows.map((r, i) => `${r1(cx(i))},${r1(y(Number(r.values[s]) || 0))}`).join(' ');
    svg += `<polyline fill="none" stroke="${colors[s]}" stroke-width="2.5" stroke-linejoin="round" points="${pts}"/>`;
    if (n <= 40) svg += rows.map((r, i) => `<circle cx="${r1(cx(i))}" cy="${r1(y(Number(r.values[s]) || 0))}" r="3" fill="${colors[s]}"/>`).join('');
  });

  let textTop = Infinity, textBottom = -Infinity;
  // Redraw the zero line on top of the bars so the baseline stays crisp.
  if (lo <= 0 && hi >= 0) svg += `<line class="axis-zero" x1="${left}" x2="${left + pw}" y1="${r1(y(0))}" y2="${r1(y(0))}"/>`;
  // Value labels: every bar (with its unit) when the axis is dropped, otherwise just the latest
  // period. Stacked bars carry totals; Shares carry the percentage inside each segment.
  if (spec.showValues) {
    const text = (v) => fmtValue(v, axisOff);
    // Fill the panel: wide bars get slightly larger labels (13–15 px); a bar tall and wide enough holds
    // its label inside, near the top, and a short one keeps it outside. Collisions use that size.
    const fill = spec.barFill === 'fill', paintW = kind === 'grouped' ? Math.max(1, sub * (k > 1 ? 0.86 : 1)) : bw;
    const fs = fill ? Math.max(13, Math.min(15, Math.round(paintW * 0.12))) : 13, fsStyle = fs !== 13 ? `;font-size:${fs}px` : '';
    const label = (x, yy, t, fill = INK) => `<text class="t-value" data-v="1" x="${r1(x)}" y="${r1(yy)}" text-anchor="middle" style="fill:${fill}${fsStyle}">${esc(t)}</text>`;
    const inside = (x, v, color) => {
      if (!fill || !(v > 0)) return '';
      const t = text(v), hh = Math.abs(y(0) - y(v));
      if (hh < fs * 2 + 6 || textWidth(t, fs, 600) > paintW - 10) return '';
      return label(x, y(v) + fs + 6, t, textOn(color));
    };
    // A label wider than its bar is raised (or, below zero, lowered) past any bar its text crosses.
    // Labels already placed count too, so labels over a group of bars stack rather than collide.
    const placed = [];
    const clear = (x, yy, t, up) => {
      const hw = textWidth(t, fs, 600) / 2 + 2, asc = fs - 1, dsc = fs + 1;
      const boxes = [...bars, ...placed];
      for (let moved = true, guard = 0; moved && guard < 20; guard++) {
        moved = false;
        boxes.forEach((b) => {
          if (b.x2 <= x - hw || b.x1 >= x + hw) return;
          if (up && b.top < yy + 3 && b.bottom > yy - asc) { yy = b.top - 5; moved = true; }
          if (!up && b.bottom > yy - dsc && b.top < yy + 3) { yy = b.bottom + dsc; moved = true; }
        });
      }
      placed.push({ x1: x - hw + 3, x2: x + hw - 3, top: yy - asc, bottom: yy + 3 }); // exact text width, so labels that fit side by side never stack
      if (up) textTop = Math.min(textTop, yy - asc);
      else textBottom = Math.max(textBottom, yy + 3);
      return yy;
    };
    const end = (x, yy, t, up, fill) => label(x, clear(x, yy, t, up), t, fill);
    const atEnd = (x, v, fill) => (v >= 0 ? end(x, y(v) - 5, text(v), true, fill) : end(x, y(v) + fs + 1, text(v), false, fill));
    // Automatic: every bar when the labels fit, otherwise just the latest period.
    const room = kind === 'grouped' ? sub : segments ? bw - 4 : band - 2;
    const fitAll = Math.max(0, ...labelled().map((v) => textWidth(segShares ? `${Math.round(v)}%` : text(v), fs, 600))) <= room;
    const pickBy = (vals) => (which === 'auto' ? new Set(fitAll ? vals.keys() : [n - 1]) : pickIndices(which, vals));
    const picked = pickBy(rows.map((r) => (kind === 'bar' ? barValue(r) : kind === 'grouped' ? 0 : kind === 'mixed' ? mixedVals(r).reduce((t, v) => t + Math.abs(v), 0) : totalOf(r))));
    const show = (i) => picked.has(i);
    if (kind === 'bar') rows.forEach((r, i) => { if (show(i)) svg += inside(cx(i), barValue(r), shade(i, spec.barColor || colors.value || PALETTE[0])) || atEnd(cx(i), barValue(r)); });
    else if (kind === 'mixed') rows.forEach((r, i) => { if (show(i)) mixedItems(r).forEach(({ measure, value }) => {
      if (!value) return;
      const color = shade(i, colors[measure]), ink = textOn(color) === '#FFFFFF' ? color : darken(color, 0.4);
      svg += atEnd(cx(i), value, ink);
    }); });
    else if (kind === 'grouped') {
      // Min and max are found per series. Within a period the tallest bar is labelled first, so the
      // others stack above it; with several series each label takes its series' colour (deepened
      // where the colour is pale) so a stacked label still says which bar it belongs to.
      const items = [];
      stackSeries.forEach((s, j) => {
        const vals = rows.map((r) => Number(r.values[s]) || 0), each = which === 'minmax' ? pickIndices(which, vals) : picked;
        rows.forEach((r, i) => { if (each.has(i)) items.push({ i, s, x: cx(i) - groupW / 2 + sub * (j + 0.5), v: vals[i] }); });
      });
      const ink = (s) => { const col = shade(n - 1, colors[s]); return textOn(col) === '#FFFFFF' ? col : darken(col, 0.4); };
      items.sort((a, b) => a.i - b.i || Math.abs(b.v) - Math.abs(a.v))
        .forEach((d) => { svg += inside(d.x, d.v, shade(d.i, colors[d.s])) || atEnd(d.x, d.v, stackSeries.length > 1 ? ink(d.s) : undefined); });
    }
    else if (kind === 'stacked-v' && spec.percent) {
      // Automatic labels every segment that fits; otherwise the chosen periods, with min and max per series.
      const per = Object.fromEntries(stackSeries.map((s) => [s, which === 'auto' ? new Set(rows.keys()) : which === 'minmax' ? pickIndices(which, rows.map((r) => Number(r.values[s]) || 0)) : picked]));
      rows.forEach((r, i) => {
      let base = 0;
      stackSeries.forEach((s) => {
        const v = Number(r.values[s]) || 0, t = fmtValue(v, false), hh = Math.abs(y(base) - y(base + v));
        if (per[s].has(i) && v > 0 && hh >= fs + 3 && textWidth(t, fs, 600) <= bw - 4) svg += label(cx(i), (y(base) + y(base + v)) / 2 + fs * 0.35, t, textOn(shade(i, colors[s]))); // tested at the size drawn
        base += Math.max(0, v);
      });
      });
    }
    else if (segments) {
      // Min and max are found per series.
      const per = Object.fromEntries(stackSeries.map((s) => [s, which === 'minmax' ? pickIndices(which, rows.map((r) => segmentDisplay(r, s))) : picked]));
      rows.forEach((r, i) => {
      let pos = 0, neg = 0;
      stackSeries.forEach((s) => {
        const v = Number(r.values[s]) || 0;
        if (!v) return;
        const keep = per[s].has(i);
        const a = v > 0 ? pos : neg, b = a + v, t = segShares ? `${Math.round(segmentDisplay(r, s))}%` : text(v), hh = Math.abs(y(a) - y(b));
        if (v > 0) pos = b; else neg = b;
        if (keep && hh >= fs + 3 && textWidth(t, fs, 600) <= bw - 4) svg += label(cx(i), (y(a) + y(b)) / 2 + fs * 0.35, t, textOn(shade(i, colors[s]))); // tested at the size drawn
      });
      });
    }
    else if (kind === 'stacked-v') {
      // Min and max are found separately above and below zero.
      const all = rows.map(sides), mm = which === 'minmax';
      const posPick = mm ? pickIndices(which, all.map(([p]) => p)) : picked, negPick = mm ? pickIndices(which, all.map(([, q]) => q)) : picked;
      all.forEach(([pos, neg], i) => {
        if (posPick.has(i) && (pos > 0 || !neg)) svg += end(cx(i), y(pos) - 5, text(pos), true);
        if (negPick.has(i) && neg < 0) svg += end(cx(i), y(neg) + 14, text(neg), false);
      });
    }
  }
  const labels = rows.map((r) => String(r.label));
  if (!xOff) svg += (() => { const shownL = xShown(spec, labels), idx = labelIndices(shownL, band); return idx.map((i) => xLabel(r1(cx(i)), top + h + 26, shownL[i], x0, x0 + w)).join('') + xEdit(spec, labels, idx, (k) => r1(cx(k)), top + h + 26); })() + axisHit(spec, 'x', left, top + h + 8, pw, 26);
  // Optional x-axis title, centred under the labels (e.g. "Years" for age profiles).
  const xTitleH = spec.xTitle && !xOff ? 24 : 0;
  if (xTitleH) svg += `<text class="t-axis-title" x="${r1(left + pw / 2)}" y="${top + h + 50}" text-anchor="middle">${esc(spec.xTitle)}</text>`;
  const hover = { regions: rows.map((_, i) => ({ x: left + band * i, y: top, w: band, h })), band: (i) => ({ x: left + band * i, y: top, w: band, h }) };
  // Bars: the marker sits after 2015's bar (the agreement came at the end of 2015), not across it.
  svg += parisMark(spec, rows.map((r) => String(r.label)), (i) => cx(i) + band / 2, top, h);
  // A raised label that would leave the plot gets headroom instead (not where panels share a scale).
  const over = top - 2 - textTop, under = textBottom - (top + h + 6);
  if (!spec.yDomain && !spec._grown && (over > 0 || under > 0)) {
    const per = (yHi - yLo) / h;
    return columnPlot({ ...spec, _grown: true, yDomain: [Math.min(dMin, yLo - Math.max(0, under) * per * 1.2), Math.max(dMax, yHi + Math.max(0, over) * per * 1.2)] }, x0, y0, w);
  }
  return { height: 30 + (spec.topPad || 0) + h + 36 + xTitleH, svg, hover };
}

// Outliers in a bar chart (Options → Outliers): the largest bars, when they dwarf the rest. Automatic:
// the largest k (up to three) where bar k is at least twice bar k + 1; or a fixed top 1–3.
function barOutliers(spec, totals) {
  const order = totals.map((t, i) => [t, i]).sort((a, b) => b[0] - a[0]), mode = spec.outlierCount || 'auto';
  let k = 0;
  if (mode === 'auto') { for (let j = 1; j <= Math.min(3, order.length - 1); j++) if (order[j - 1][0] > 0 && order[j - 1][0] >= 2 * order[j][0]) k = j; }
  else k = Math.min(Number(mode) || 0, Math.max(0, order.length - 1));
  return new Set(order.slice(0, k).map(([, i]) => i));
}
// Break long bars cuts only outliers that would run past the scale the other bars set (their
// largest × 1.18); a tied or modest "outlier" is drawn to scale. Returns the rows to cut and that scale.
function barCuts(spec, totals) {
  const out = barOutliers(spec, totals), restMax = Math.max(0, ...totals.filter((_, i) => !out.has(i))), cap = restMax * 1.18;
  const cut = new Set([...out].filter((i) => restMax > 0 && totals[i] > cap));
  return { cut, cap };
}
function hbarPlot(spec, x0, y0, w) {
  const { rows, colors, unit } = spec;
  // Separate panel: the outliers on their own scale, then the rest on a smaller one. Only when the
  // outliers are the first rows, so hover and tooltips keep the rows' order.
  if (spec.outliers === 'split' && rows.length > 1) {
    const ss = spec.activeSeries || spec.series || [], tot = rows.map((r) => (spec.kind === 'stacked-h' ? ss.reduce((t, x) => t + Math.max(Number(r.values[x]) || 0, 0), 0) : Math.abs(Number(r.value) || 0)));
    const out = barOutliers(spec, tot);
    if (out.size && out.size < rows.length) {
      // The outliers keep their order in the first panel and the rest theirs in the second; hover
      // regions are listed in the rows' original order, so tooltips still find the right row.
      const topIdx = rows.map((_, i) => i).filter((i) => out.has(i)), restIdx = rows.map((_, i) => i).filter((i) => !out.has(i));
      const names = topIdx.map((i) => rows[i].label), plural = spec.placePlural || spec.rankPlace?.[1] || 'countries';
      // Both panels share the name and value columns, so their bars start and end in line.
      const vt = labelFormatter(spec), labelWidth = Math.min(230, Math.max(120, w * 0.42), Math.max(...rows.map((r) => textWidth(r.label, 16))) + 14);
      const valueWidth = spec.noTotals ? 12 : Math.max(...tot.map((t) => textWidth(vt(t), 16, 600))) + 12, same = { outliers: 'full', xMax: undefined, labelWidth, valueWidth };
      const a = hbarPlot({ ...spec, ...same, rows: topIdx.map((i) => rows[i]) }, x0, y0, w);
      const head = 34, yb = y0 + a.height + head;
      const b = hbarPlot({ ...spec, ...same, rows: restIdx.map((i) => rows[i]) }, x0, yb, w);
      const note = `Other ${plural} (excluding ${names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`}), on a smaller scale`;
      const svg = a.svg + `<line x1="${x0}" x2="${r1(x0 + w)}" y1="${r1(y0 + a.height + 6)}" y2="${r1(y0 + a.height + 6)}" stroke="#D3DCDE" stroke-dasharray="4 4"/>`
        + `<text class="t-axis" x="${x0}" y="${r1(y0 + a.height + 26)}" style="font-size:14px;font-weight:600;fill:#3A4A50">${esc(truncate(note, 14, 600, BODY, w))}</text>` + b.svg;
      const regions = [], bands = [];
      topIdx.forEach((orig, k) => { regions[orig] = a.hover.regions[k]; bands[orig] = a.hover.band(k); });
      restIdx.forEach((orig, k) => { regions[orig] = b.hover.regions[k]; bands[orig] = b.hover.band(k); });
      return { height: a.height + head + b.height, svg, hover: { regions, band: (i) => bands[i] }, unit };
    }
  }
  if (!rows.length) return { height: 40, svg: `<text class="t-axis" x="${x0}" y="${y0 + 24}">No activity in the categories shown.</text>`, hover: { regions: [], band: () => ({ x: 0, y: 0, w: 0, h: 0 }) } };
  const stackSeries = spec.activeSeries || spec.series || [];
  const stacked = spec.kind === 'stacked-h';
  // With "Retirements as negative", retirements extend left of a zero line and the other categories
  // right; each side is labelled with its own amount (no net total).
  const side = (r, sign) => stackSeries.reduce((t, s) => { const v = Number(r.values[s]) || 0; return t + (sign > 0 ? Math.max(v, 0) : Math.min(v, 0)); }, 0);
  const diverging = stacked && rows.some((r) => side(r, -1) < 0);
  const totals = rows.map((r) => (stacked ? (diverging ? side(r, 1) : stackSeries.reduce((t, s) => t + (Number(r.values[s]) || 0), 0)) : Math.abs(Number(r.value) || 0)));
  const negs = rows.map((r) => (diverging ? side(r, -1) : 0));
  const maxNeg = Math.max(...negs.map(Math.abs), 0);
  const valueText = labelFormatter(spec);
  // Names give way (truncated) before the bars do in a narrow panel.
  const labelW = spec.labelWidth || Math.min(230, Math.max(120, w * 0.42), Math.max(...rows.map((r) => textWidth(r.label, 16))) + 14);
  const valueW = spec.valueWidth || (spec.noTotals ? 12 : Math.max(...totals.map((t) => textWidth(valueText(t), 16, 600))) + 12);
  const negW = diverging ? Math.max(...negs.filter((v) => v < 0).map((v) => textWidth(valueText(v), 16, 600))) + 12 : 0;
  const left = x0 + labelW + negW, pw = Math.max(80, w - labelW - negW - valueW);
  // Break long bars: the other bars set the scale; outliers run to the end of the plot, cut with a
  // break mark, their segments in proportion and their full value labelled.
  const { cut, cap } = spec.outliers === 'break' && rows.length > 1 ? barCuts(spec, totals) : { cut: new Set(), cap: 0 };
  const max = cut.size ? cap + maxNeg : spec.xMax || (Math.max(...totals, 0) + maxNeg) || 1, zero = left + (maxNeg / max) * pw; // zero = left when nothing is negative
  const rowH = spec.rowHeight || 30, barH = Math.min(20, rowH - 10), top = y0 + 4;
  let svg = '';
  rows.forEach((r, i) => {
    const cy = top + i * rowH + rowH / 2;
    svg += `<text class="t-axis" x="${r1(x0 + labelW - 10)}" y="${r1(cy + 5)}" text-anchor="end">${esc(truncate(r.label, 16, 400, BODY, labelW - 14))}</text>`; // names keep their own column
    let xx = zero;
    // A thin white rule between stacked segments, so neighbouring shades stay distinct.
    const sepV = (px) => `<line class="seg-sep" x1="${r1(px)}" x2="${r1(px)}" y1="${r1(cy - barH / 2)}" y2="${r1(cy + barH / 2)}" stroke="#fff" stroke-width="1.5"/>`;
    if (stacked) {
      let nx = zero;
      const squeeze = cut.has(i) ? (left + pw - zero) / ((totals[i] / max) * pw) : 1; // an outlier's positive side fills the plot
      stackSeries.forEach((s) => {
        const v = Number(r.values[s]) || 0, ww = (Math.abs(v) / max) * pw * (v > 0 ? squeeze : 1);
        if (!(ww > 0)) return;
        if (v > 0) {
          svg += `<rect x="${r1(xx)}" y="${r1(cy - barH / 2)}" width="${r1(ww)}" height="${barH}" fill="${colors[s]}"/>` + (xx > zero ? sepV(xx) : '');
          // Segment labels (Closure commitments): the value inside each segment wide enough to hold it.
          if (spec.segmentLabels) {
            const t = spec.segmentLabels(v, s), hatched = String(colors[s]).startsWith('hatch:');
            if (t && textWidth(t, 13, 600) + 10 <= ww) svg += `<text class="t-value" data-v="1" x="${r1(xx + ww / 2)}" y="${r1(cy + 4.5)}" text-anchor="middle" style="fill:${hatched ? INK : textOn(colors[s])}${hatched ? ';stroke:#fff;stroke-width:3px;paint-order:stroke' : ''}">${esc(t)}</text>`;
          }
          xx += ww;
        }
        else { svg += `<rect x="${r1(nx - ww)}" y="${r1(cy - barH / 2)}" width="${r1(ww)}" height="${barH}" fill="${colors[s]}"/>` + (nx < zero ? sepV(nx) : ''); nx -= ww; }
      });
      if (negs[i] < 0 && !spec.noTotals) svg += `<text class="t-label" data-v="1" x="${r1(nx - 6)}" y="${r1(cy + 5)}" text-anchor="end">${esc(valueText(negs[i]))}</text>`;
      if (diverging && !(totals[i] > 0)) return; // nothing on the positive side to label
    } else {
      const ww = cut.has(i) ? pw : (totals[i] / max) * pw;
      svg += `<rect x="${left}" y="${r1(cy - barH / 2)}" width="${r1(Math.max(ww, totals[i] ? 1 : 0))}" height="${barH}" fill="${r.color || colors.value || PALETTE[0]}"/>`;
      xx = left + ww;
    }
    // The break mark: a white double slash across the bar near its end.
    if (cut.has(i)) { const bx = r1(left + pw - 16); svg += `<path d="M${bx - 7},${r1(cy + barH / 2 + 3)} L${bx - 1},${r1(cy - barH / 2 - 3)} M${bx + 1},${r1(cy + barH / 2 + 3)} L${bx + 7},${r1(cy - barH / 2 - 3)}" stroke="#fff" stroke-width="3.5"/>`; }
    if (!spec.noTotals) svg += `<text class="t-label" data-v="1" x="${r1(xx + 6)}" y="${r1(cy + 5)}">${esc(valueText(totals[i]))}</text>`;
  });
  svg += `<line class="axis-zero" x1="${r1(zero)}" x2="${r1(zero)}" y1="${top}" y2="${top + rows.length * rowH}"/>`;
  const hover = { regions: rows.map((_, i) => ({ x: x0, y: top + i * rowH, w, h: rowH })), band: (i) => ({ x: x0, y: top + i * rowH, w, h: rowH }) };
  return { height: rows.length * rowH + 10, svg, hover, unit };
}

// Country rankings, Bars in a grid: one panel per status with its own top N, ranked bars in the
// status color, the panel's status as its heading and a quiet line for the countries left out.
function rankGridPlot(spec, x0, y0, w) {
  const panels = spec.rankPanels, n = panels.length;
  // Columns follow the count (2 side by side, 3 in a row, 4 as 2 × 2, more in rows of 3), but never
  // narrower than a panel needs for names, bars and values: fewer columns on narrow screens.
  const MIN_PANEL = 340, gapX = 44, gapY = 30;
  let cols = n === 3 ? 3 : n <= 4 ? 2 : 3;
  while (cols > 1 && (w - gapX * (cols - 1)) / cols < MIN_PANEL) cols--;
  const cw = (w - gapX * (cols - 1)) / cols, head = 28;
  let svg = '', y = y0;
  const regions = [], bands = [];
  for (let r = 0; r * cols < n; r++) {
    const row = panels.slice(r * cols, r * cols + cols);
    const drawn = row.map((p, c) => {
      const cx = x0 + c * (cw + gapX);
      // A panel per status (one colour, own scale), or a panel per period (stacked by status, shared scale).
      const sub = p.series
        ? hbarPlot({ ...spec, kind: 'stacked-h', rows: p.rows, activeSeries: p.series, xMax: spec.rankShared }, cx, y + head, cw)
        : hbarPlot({ ...spec, kind: 'hbar', rows: p.rows.map((x) => ({ ...x, value: x.values[p.name], color: spec.colors[p.name] })), activeSeries: [p.name] }, cx, y + head, cw);
      return { p, cx, sub };
    });
    const rowH = Math.max(...drawn.map((d) => d.sub.height));
    drawn.forEach(({ p, cx, sub }) => {
      svg += panelHead(spec, p.name, cx, y + 18, 16, p.name, cw);
      svg += sub.svg;
      if (p.restNote) svg += `<text class="t-axis" x="${r1(cx)}" y="${r1(y + head + rowH + 14)}" style="font-size:14px;fill:#3A4A50">${esc(truncate(p.restNote, 14, 400, BODY, cw))}</text>`;
      sub.hover.regions.forEach((reg, i) => { regions.push(reg); bands.push(sub.hover.band(i)); });
    });
    y += head + rowH + (panels.some((p) => p.restNote) ? 22 : 0) + gapY;
  }
  return { height: y - y0 - gapY, svg, hover: { regions, band: (i) => bands[i] }, unit: spec.unit };
}

// Ranking table drawn as part of the figure: periods side by side, top N rows each, then a
// "Remaining k countries" row giving the value and global share of everyone not shown.
function rankTablePlot(spec, x0, y0, w) {
  const periods = spec.ranking.periods, n = spec.topN, gap = 36;
  const bw = periods.length > 1 ? (w - gap * (periods.length - 1)) / periods.length : w;
  const valueLabel = spec.valueLabel || spec.unit;
  const valueW = Math.max(84, textWidth(valueLabel, 16, 600) + 14);
  const cols = [
    { key: 'rank', label: 'Rank', w: 46, align: 'start' },
    { key: 'country', label: ((w) => w.charAt(0).toUpperCase() + w.slice(1))((spec.rankPlace || ['country'])[0]), w: 0, align: 'start' },
    { key: 'value', label: valueLabel, w: valueW, align: 'end' },
    { key: 'share', label: 'Share', w: 68, align: 'end' },
  ];
  if (bw - 46 - valueW - 68 - 96 >= 150) cols.push({ key: 'cumulative', label: 'Cumulative', w: 96, align: 'end' });
  cols[1].w = bw - cols.reduce((t, c) => t + c.w, 0);
  // A single-period figure carries its period in the subtitle, so the period heading is dropped.
  const head = periods.length > 1 ? 32 : 0;
  const rowH = 30, headTop = y0, colHeadY = y0 + 20 + head, bodyTop = y0 + 30 + head;
  const shown = Math.max(...periods.map((p) => Math.min(n, p.items.length)), 0);
  const hasRest = periods.some((p) => p.items.length > n);
  let svg = '';
  periods.forEach((period, pi) => {
    const bx = x0 + pi * (bw + gap);
    let cx = bx;
    const colX = cols.map((c) => { const x = cx; cx += c.w; return x; });
    const tx = (ci) => (cols[ci].align === 'end' ? colX[ci] + cols[ci].w - 6 : colX[ci] + (ci === 0 ? 0 : 6));
    if (head) svg += panelHead(spec, period.label, bx, headTop + 20, 18);
    cols.forEach((c, ci) => { svg += `<text class="t-axis-title" x="${r1(tx(ci))}" y="${colHeadY}" text-anchor="${c.align}">${esc(c.label)}</text>`; });
    svg += `<line class="axis-zero" x1="${bx}" x2="${r1(bx + bw)}" y1="${colHeadY + 10}" y2="${colHeadY + 10}"/>`;
    const items = period.items.slice(0, n);
    items.forEach((item, ri) => {
      const yy = bodyTop + ri * rowH + 20;
      const cells = { rank: String(Math.round(Number(item.rank)) || ri + 1), country: item.country, value: formatValue(item.value), share: item.share ?? '', cumulative: item.cumulative ?? '' };
      cols.forEach((c, ci) => {
        const text = c.key === 'country' ? truncate(cells.country, 16, 400, BODY, c.w - 12) : cells[c.key];
        svg += `<text class="${c.key === 'value' ? 't-label' : 't-axis'}" x="${r1(tx(ci))}" y="${yy}" text-anchor="${c.align}">${esc(text)}</text>`;
      });
      svg += `<line class="grid" x1="${bx}" x2="${r1(bx + bw)}" y1="${bodyTop + (ri + 1) * rowH}" y2="${bodyTop + (ri + 1) * rowH}"/>`;
    });
    const rest = period.items.slice(n);
    if (rest.length) {
      const yy = bodyTop + shown * rowH + 26;
      const restValue = rest.reduce((t, item) => t + (Number(item.value) || 0), 0);
      const cum = parseFloat(String(items.at(-1)?.cumulative ?? '').replace('%', ''));
      const restShare = Number.isFinite(cum) ? `${Math.max(0, 100 - cum).toFixed(1)}%` : '';
      const label = `Remaining ${rest.length} ${(spec.rankPlace || ['country', 'countries'])[rest.length === 1 ? 0 : 1]}`;
      svg += `<line class="axis-zero" x1="${bx}" x2="${r1(bx + bw)}" y1="${bodyTop + shown * rowH + 4}" y2="${bodyTop + shown * rowH + 4}" style="stroke-width:.75"/>`;
      svg += `<text class="t-axis" x="${bx}" y="${yy}" style="font-style:italic">${esc(truncate(label, 16, 400, BODY, cols[0].w + cols[1].w - 6))}</text>`;
      svg += `<text class="t-label" x="${r1(tx(2))}" y="${yy}" text-anchor="end">${esc(formatValue(restValue))}</text>`;
      svg += `<text class="t-axis" x="${r1(tx(3))}" y="${yy}" text-anchor="end">${esc(restShare)}</text>`;
    }
  });
  const height = 30 + head + shown * rowH + (hasRest ? 40 : 6);
  return { height, svg, hover: { regions: [] } };
}

// Small multiples: one panel per region or status (lines or bars), on a shared or independent
// scale, each titled with its (possibly renamed) series name.
function gridPlot(spec, x0, y0, w) {
  const shownSeries = spec.activeSeries || spec.series;
  // Several measures per region: one panel per region holding its measures.
  // Panels: one dataset per region (age profiles), each stacked by the same series.
  const groups = spec.panels
    ? spec.panels.map((p) => ({ key: p.title, title: p.title, members: shownSeries, rows: p.rows }))
    : spec.measureOf
    ? [...new Set(shownSeries.map((s) => spec.measureOf[s].geo))].map((g) => ({ key: g, title: g, members: shownSeries.filter((s) => spec.measureOf[s].geo === g) }))
    : shownSeries.map((s) => ({ key: s, title: null, members: [s] }));
  const series = groups.map((g) => g.key), n = series.length;
  // Columns: 2 → one row of 2, 3 → one row of 3, 4 → 2 × 2, 5–9 → rows of 3.
  const cols = n <= 1 ? 1 : n === 3 ? 3 : n <= 4 ? 2 : 3, gapX = 36, gapY = 22;
  const cw = (w - gapX * (cols - 1)) / cols;
  const label = (s) => spec.seriesLabels?.[s] ?? s;
  const value = (r, s) => Number(r.values[s]) || 0;
  let domain = null;
  if (spec.gridScale !== 'independent') {
    const vals = spec.panels
      ? spec.panelGrouped ? spec.panels.flatMap((p) => p.rows.flatMap((r) => shownSeries.map((s) => value(r, s))))
      : spec.panels.flatMap((p) => p.rows.flatMap((r) => { let pos = 0, neg = 0; shownSeries.forEach((s) => { const v = value(r, s); if (v >= 0) pos += v; else neg += v; }); return [pos, neg, spec.refOff ? 0 : refValue({ ...spec, activeSeries: shownSeries }, r)]; }))
      : spec.rows.flatMap((r) => shownSeries.map((s) => value(r, s)));
    domain = [Math.min(0, ...vals), Math.max(0, ...vals)];
    // Panels share one scale, so they can't each grow for their labels: leave room for them up front.
    if (spec.showValues) domain = [domain[0] * 1.14, domain[1] * 1.14];
  }
  // The first panel carries a key instead of a legend: added / retired / net change for region
  // measures, or the stacked series for panels. It wraps to the panel width; every panel keeps
  // the same offset so the axes line up.
  const keyName = (x) => spec.seriesLabels?.[x] ?? (spec.measureOf ? spec.measureOf[x].measure : spec.toggle ? capitalize(x) : x);
  // On screen the panel key lists every series, hidden ones greyed out, and a click hides or shows
  // one; downloads list only what is shown.
  const refKey = spec.refLine && (spec._editable || !spec.refOff) ? [[spec.refLine.label, 'dash']] : [];
  const keyItems = spec.hideLegend ? [] : spec.panels ? [...(spec._editable ? spec.series : shownSeries).map((x) => [x, 'box']), ...refKey]
    : spec.measureOf && spec.gridChart !== 'line' ? (() => {
      const pool = spec._editable ? spec.series : shownSeries, geo0 = spec.measureOf[pool[0]]?.geo;
      return [['Added', 'box'], ['Retired', 'box'], ['Net change', 'line']].map(([m, shape]) => [pool.find((x) => spec.measureOf[x].geo === geo0 && spec.measureOf[x].measure === m), shape]).filter(([x]) => x);
    })()
    : [];
  // Panels (age profiles, status grids) carry the key as one row across the whole grid, above the
  // region names, left-aligned with the title and running past the first panel as needed;
  // region measures keep theirs under the first panel's title.
  const keyAbove = !!spec.panels, keyWidth = keyAbove ? w : cw;
  const keyLayout = [];
  { let kx = 0, line = 0;
    keyItems.forEach(([x, shape]) => {
      const iw = (shape === 'box' ? 15 : 20) + textWidth(keyName(x), 13, 600);
      if (kx > 0 && kx + iw > keyWidth) { kx = 0; line += 1; }
      keyLayout.push({ x, shape, dx: kx, line });
      kx += iw + 14;
    });
  }
  const keyLines = keyLayout.length ? keyLayout.at(-1).line + 1 : 0;
  const drawKey = (kx0, ky0) => keyLayout.map(({ x, shape, dx, line: ln }) => {
    const isRef = shape === 'dash', c = isRef ? spec.refLine.color : spec.colors[x], kx = kx0 + dx, ky = ky0 + 18 * ln;
    const keyed = spec.panels || spec.measureOf, off = keyed && (isRef ? !!spec.refOff : !shownSeries.includes(x)), dim = off ? ' opacity="0.3"' : '';
    const iw = (shape === 'box' ? 15 : 20) + textWidth(keyName(x), 13, 600);
    // Grid keys: the swatch changes the colour (series keys only), the name hides or shows.
    const sw = keyed && spec._editable && !spec.measureOf && !isRef ? 16 : 0;
    const toggle = keyed && spec._editable ? `${sw ? `<rect class="legend-swatch" data-series="${esc(x)}" x="${r1(kx - 3)}" y="${ky - 4}" width="${sw + 2}" height="19"><title>Change colour</title></rect>` : ''}<rect class="legend-toggle" data-series="${esc(spec.measureOf ? spec.measureOf[x].measure : x)}" x="${r1(kx - 3 + sw + 2)}" y="${ky - 4}" width="${r1(iw + 6 - sw - 2)}" height="19"><title>${off ? 'Show' : 'Hide'} this category</title></rect>` : '';
    return (shape === 'box' ? `<rect x="${r1(kx)}" y="${ky}" width="11" height="11" fill="${c}"${dim}/>` : `<line x1="${r1(kx)}" x2="${r1(kx + 16)}" y1="${ky + 5.5}" y2="${ky + 5.5}" stroke="${c}" stroke-width="2.5"${shape === 'dash' ? ' stroke-dasharray="5 3"' : ''}${dim}/>`)
      + `<text class="t-key" x="${r1(kx + (shape === 'box' ? 15 : 20))}" y="${ky + 10}"${dim}>${esc(keyName(x))}</text>${toggle}`;
  }).join('');
  let svg = '', y = y0, rowH = 0;
  if (keyAbove && keyLines) { svg += drawKey(x0, y0 + 2); y = y0 + 18 * keyLines + 16; }
  const cells = [];
  groups.forEach(({ key: s, title: groupTitle, members, rows: rowsOf }, k) => {
    const col = k % cols;
    if (col === 0 && k > 0) { y += rowH + gapY; rowH = 0; }
    const cx = x0 + col * (cw + gapX);
    const title = truncate(groupTitle ?? label(s), 16, 700, HEAD, cw - 8);
    // A region's panel heading is renamed in place; a series panel's heading through the legend names.
    svg += groupTitle != null ? panelHead(spec, groupTitle, cx, y + 16, 16, groupTitle, cw - 8)
      : `<text class="t-label" x="${r1(cx)}" y="${y + 16}" style="font-family:'${HEAD}',sans-serif;font-size:16px;font-weight:700">${esc(title)}</text>`;
    if (groupTitle != null) {
      // A region's panel: its series stacked (net change as a line), or as lines named by measure.
      const line = (!spec.panels || spec.panelArea || spec.panelGrouped) && spec.gridChart === 'line';
      const seriesLabels = spec.measureOf ? { ...Object.fromEntries(members.map((m) => [m, spec.measureOf[m].measure])), ...(spec.seriesLabels || {}) } : spec.seriesLabels;
      const sub = {
        ...spec, inPanel: true, kind: line ? 'lines' : spec.panelGrouped ? 'grouped' : 'stacked-v', series: members, activeSeries: members, markers: [], seriesLabels, rows: rowsOf || spec.rows,
        area: line && spec.area ? (members.length > 1 ? (spec.area === 'stacked' ? 'stacked' : 'overlap') : true) : false,
        overlaySeries: line || !spec.measureOf ? [] : members.filter((m) => spec.measureOf[m].measure === 'Net change'),
        // Show values applies to each region's panel (stack totals or segments, per Label and Stacks).
        plotHeight: spec.cellPlotHeight || (cols === 3 ? 150 : 180), yDomain: domain, hideYTitle: true, tickCount: 4, showValues: !!spec.showValues,
        topPad: keyLines && !keyAbove ? 12 + 18 * keyLines : 0,
        xTitle: k + cols >= n ? spec.xTitle : undefined, // only panels with nothing below them carry the axis title
      };
      const plot = (line ? linePlot : columnPlot)(sub, cx, y, cw);
      svg += plot.svg;
      if (k === 0 && !keyAbove) svg += drawKey(cx, y + 29);
      cells.push({ ...plot.hover, members, rows: rowsOf });
      rowH = Math.max(rowH, plot.height);
      return;
    }
    if (spec._editable) svg += `<rect class="legend-rename" data-field="legend" data-series="${esc(s)}" x="${r1(cx - 3)}" y="${y - 2}" width="${r1(textWidth(title, 16, 700, HEAD) + 8)}" height="24"><title>Click to rename</title></rect>`;
    const line = spec.gridChart === 'line';
    const sub = {
      ...spec, inPanel: true, kind: line ? 'lines' : 'bar', series: [s], activeSeries: [s], markers: [],
      rows: line ? spec.rows : spec.rows.map((r) => ({ ...r, value: value(r, s) })),
      signed: true, barColor: spec.colors[s], plotHeight: spec.cellPlotHeight || (cols === 3 ? 150 : 180),
      yDomain: domain, hideYTitle: true, tickCount: 4,
    };
    const plot = (line ? linePlot : columnPlot)(sub, cx, y, cw);
    svg += plot.svg;
    cells.push(plot.hover);
    rowH = Math.max(rowH, plot.height);
  });
  const regions = [], where = [];
  cells.forEach((h, c) => h.regions.forEach((r, i) => { regions.push(r); where.push([c, i]); }));
  const at = (k, fn) => cells[where[k][0]][fn](where[k][1]);
  const hover = { regions, rowIndex: (k) => where[k][1], seriesName: (k) => series[where[k][0]], seriesNames: (k) => cells[where[k][0]].members || [series[where[k][0]]], panelRows: (k) => cells[where[k][0]].rows };
  if (cells[0]?.guide) { hover.guide = (k) => at(k, 'guide'); hover.dots = (k) => at(k, 'dots'); } else hover.band = (k) => at(k, 'band');
  return { height: y - y0 + rowH, svg, hover };
}

// Unit by unit (beeswarm): each unit is a circle at its start year, sized by capacity (area), in one
// row per group (e.g. combustion technology) and coloured by series. Circles are packed outwards
// from each row's centre line, largest first; a crowded fleet shrinks every circle until the
// fullest row fits spec.maxRowHalf. spec.shadeBefore greys the years before a cut-off (with a label).
function swarmPlot(spec, x0, y0, w) {
  const pts = spec.points || [];
  if (!pts.length) return { height: 40, svg: `<text class="t-axis" x="${x0}" y="${y0 + 24}">No units to show.</text>`, hover: { regions: [], band: () => ({ x: 0, y: 0, w: 0, h: 0 }) } };
  const colors = spec.colors || {}, sizeRef = 1000, maxHalf = spec.maxRowHalf || 70;
  const groups = (spec.swarmRows || ['']).filter((g) => pts.some((p) => (p.row ?? '') === g));
  const labelW = groups.some(Boolean) ? Math.max(...groups.map((g) => textWidth(g, 16))) + 16 : 0;
  const lo = Math.max(spec.xMin ?? -Infinity, Math.floor(Math.min(...pts.map((p) => p.x)) / 10) * 10), hi = (spec.xMax ?? Math.max(...pts.map((p) => p.x))) + 1;
  const left = x0 + labelW + 8, pw = w - labelW - 16, xAt = (v) => left + ((Math.min(Math.max(v, lo), hi) - lo) / (hi - lo)) * pw;
  // Years are whole numbers: a crowded row spreads its units across their year (still within it).
  const xv = pts.map((p) => p.x);
  groups.forEach((g) => {
    const idx = pts.map((p, i) => ((p.row ?? '') === g ? i : -1)).filter((i) => i >= 0);
    if (idx.length <= 150) return;
    const byYear = new Map();
    idx.forEach((i) => { const y = pts[i].x; if (!byYear.has(y)) byYear.set(y, []); byYear.get(y).push(i); });
    byYear.forEach((list, y) => list.forEach((i, j) => { xv[i] = y + ((j + 0.5) / list.length - 0.5) * 0.9; }));
  });
  const pack = (k) => groups.map((g) => {
    const items = pts.map((p, i) => ({ i, x: xAt(xv[i]), r: Math.max(1.1, k * Math.sqrt(p.mw)) })).filter((it) => (pts[it.i].row ?? '') === g).sort((a, b) => b.r - a.r || a.x - b.x);
    const bw = 2 * Math.max(...items.map((it) => it.r)) + 2, bins = new Map();
    for (const it of items) {
      const b = Math.floor(it.x / bw), near = [];
      for (let d = -1; d <= 1; d++) for (const q of bins.get(b + d) || []) {
        const dx = Math.abs(q.x - it.x), rr = q.r + it.r + 0.6;
        if (dx < rr) near.push([q.y, Math.sqrt(rr * rr - dx * dx)]);
      }
      const cands = [0];
      near.forEach(([qy, h]) => cands.push(qy + h, qy - h));
      cands.sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
      it.y = cands.find((y) => near.every(([qy, h]) => Math.abs(qy - y) >= h - 1e-6)) ?? 0;
      if (!bins.has(b)) bins.set(b, []);
      bins.get(b).push(it);
    }
    return items;
  });
  let rMax = Math.max(6, Math.min(14, w / 55)), rows = [];
  for (let iter = 0; iter < 12; iter++) {
    rows = pack(rMax / Math.sqrt(sizeRef));
    const ext = Math.max(...rows.map((items) => Math.max(...items.map((it) => Math.abs(it.y) + it.r))));
    if (ext <= maxHalf || rMax <= 1.6) break;
    rMax = Math.max(1.6, rMax * Math.max(0.6, Math.sqrt(maxHalf / ext) * 0.98));
  }
  const k = rMax / Math.sqrt(sizeRef);
  // Size key: a few capacities drawn at the scale used.
  let svg = `<text class="t-axis" x="${x0}" y="${y0 + 18}" style="font-weight:600">Capacity (MW)</text>`;
  let kx = x0 + textWidth('Capacity (MW)', 16, 600) + 16;
  const keys = [100, 500, 1000], keyR = Math.max(...keys.map((v) => k * Math.sqrt(v)));
  keys.forEach((v) => {
    const r = Math.max(1.1, k * Math.sqrt(v));
    svg += `<circle cx="${r1(kx + r)}" cy="${r1(y0 + 13)}" r="${r1(r)}" fill="none" stroke="#7a888d" stroke-width="1"/>`;
    svg += `<text class="t-axis" x="${r1(kx + 2 * r + 5)}" y="${y0 + 18}">${v.toLocaleString('en-US')}</text>`;
    kx += 2 * r + 5 + textWidth(v.toLocaleString('en-US'), 16) + 16;
  });
  // The shaded band's label gets its own strip above the first row, clear of the circles.
  const strip = spec.shadeBefore?.label ? 26 : 0;
  const top = y0 + Math.max(26, 13 + keyR) + 16, mids = [];
  let y = top + strip;
  rows.forEach((items) => { const e = Math.max(12, ...items.map((it) => Math.abs(it.y) + it.r)); mids.push(y + e + 6); y += 2 * e + 18; });
  const bottom = y;
  if (spec.shadeBefore && spec.shadeBefore.x > lo) {
    const sx = xAt(spec.shadeBefore.x);
    svg += `<rect x="${r1(left)}" y="${r1(top)}" width="${r1(sx - left)}" height="${r1(bottom - top)}" fill="#E9EDEE"/>`;
    svg += `<line x1="${r1(sx)}" x2="${r1(sx)}" y1="${r1(top)}" y2="${r1(bottom)}" stroke="${INK}" stroke-width="1.2" stroke-dasharray="6 4"/>`;
    if (spec.shadeBefore.label && textWidth(spec.shadeBefore.label, 14, 600) + 12 < sx - left) svg += `<text class="t-axis" x="${r1(left + 6)}" y="${r1(top + 16)}" style="font-size:14px;font-weight:600">${esc(spec.shadeBefore.label)}</text>`;
  }
  const step = pw / (hi - lo) * 10 < 34 ? 20 : 10;
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) svg += `<text class="t-axis" x="${r1(xAt(t))}" y="${r1(bottom + 20)}" text-anchor="middle">${t}</text>`;
  svg += `<line x1="${r1(left)}" x2="${r1(left + pw)}" y1="${r1(bottom)}" y2="${r1(bottom)}" stroke="#c2cacc"/>`;
  svg += `<text class="t-axis" x="${r1(left + pw / 2)}" y="${r1(bottom + 46)}" text-anchor="middle" style="font-weight:600">${esc(spec.xTitle || 'Start year')}</text>`;
  const placed = [];
  rows.forEach((items, gi) => {
    const cy = mids[gi];
    svg += `<line x1="${r1(left)}" x2="${r1(left + pw)}" y1="${r1(cy)}" y2="${r1(cy)}" stroke="#d9dfe0"/>`;
    if (groups[gi]) svg += `<text class="t-axis" x="${r1(x0 + labelW)}" y="${r1(cy + 5)}" text-anchor="end">${esc(groups[gi])}</text>`;
    items.forEach((it) => placed.push({ ...it, cy: cy + it.y }));
  });
  // Series listed first in spec.series are drawn last (on top).
  const order = Object.fromEntries((spec.series || []).map((n, i) => [n, -i]));
  placed.sort((a, b) => (order[pts[a.i].series] ?? 0) - (order[pts[b.i].series] ?? 0));
  // Categories switched off in the legend stay in place as faint outlines on screen (so the swarm
  // keeps its shape and the units still shown are easy to find) and no longer answer to hover.
  // Downloads leave them out, as they leave out the hidden legend items.
  const shown = new Set(spec.activeSeries || spec.series || []), on = (it) => !spec.activeSeries || shown.has(pts[it.i].series);
  [...(spec._export ? [] : placed.filter((it) => !on(it))), ...placed.filter(on)].forEach((it) => {
    const c = colors[pts[it.i].series] || PALETTE[0];
    svg += on(it)
      ? `<circle cx="${r1(it.x)}" cy="${r1(it.cy)}" r="${r1(it.r)}" fill="${c}" fill-opacity=".9" stroke="#fff" stroke-width="${it.r > 3 ? 0.6 : 0.3}"/>`
      : `<circle cx="${r1(it.x)}" cy="${r1(it.cy)}" r="${r1(it.r)}" fill="#eef1f2" stroke="#dde3e5" stroke-width=".4"/>`;
  });
  const pad = (it) => Math.max(it.r, 2.5);
  const hits = placed.filter(on).sort((a, b) => b.r - a.r); // small circles last, so on top
  const hover = {
    regions: hits.map((it) => ({ x: it.x - pad(it), y: it.cy - pad(it), w: 2 * pad(it), h: 2 * pad(it) })),
    rowIndex: (i) => hits[i].i,
    ring: (i) => ({ x: r1(hits[i].x), y: r1(hits[i].cy), r: r1(hits[i].r + 2) }),
  };
  return { height: bottom + 56 - y0, svg, hover };
}

// Changes by country: each country's value in two periods (spec.changeRows: [{label, a, b}]), shown
// as arrows from the first period to the second in an Increased and a Decreased panel, as net change
// bars (gains right, losses left), or as a before-and-after scatter where countries above the
// diagonal grew. Figure options pick how many countries (topN), the ranking (change or percentage
// change, the latter only for countries at least spec.pctMin in the first period) and the scale.
export const CHANGE_COLOURS = { up: '#A93841', down: '#016B83', flat: '#9AABAF' };
// An x-axis label, centred on its tick unless that would run past the figure's edge: then it is
// aligned to the edge (end or start) so a long last label ("2026, no month") stays whole.
function xLabel(x, y, text, minX, maxX) {
  const tw = textWidth(String(text), 16), anchor = x + tw / 2 > maxX ? 'end' : x - tw / 2 < minX ? 'start' : 'middle';
  const ax = anchor === 'end' ? Math.max(x, maxX) : anchor === 'start' ? Math.min(x, minX) : x;
  return `<text class="t-axis" x="${r1(anchor === 'middle' ? x : anchor === 'end' ? Math.min(ax, maxX) : Math.max(ax, minX))}" y="${y}" text-anchor="${anchor}">${esc(text)}</text>`;
}
function changeSet(spec) {
  const rows = (spec.changeRows || []).map((r, i) => ({ ...r, i, change: r.b - r.a, pct: r.a > 0 ? (r.b - r.a) / r.a : null }));
  const byPct = spec.rankBy === 'pct', key = (r) => (byPct ? r.pct : r.change);
  const pool = byPct ? rows.filter((r) => r.pct != null && r.a >= (spec.pctMin || 0)) : rows;
  const n = spec.topN === 'all' ? Infinity : Number(spec.topN) || 15;
  const up = pool.filter((r) => r.change > 0).sort((x, y) => key(y) - key(x) || y.b - x.b);
  const down = pool.filter((r) => r.change < 0).sort((x, y) => key(x) - key(y) || y.a - x.a);
  // Nothing to show: either no country changed, or (percentage ranking) none that changed started at
  // or above the minimum.
  const changed = rows.some((r) => r.change !== 0);
  const empty = !changed ? 'No country changed between these periods.'
    : `No country that changed had at least ${smallValue(spec.pctMin || 0)}${spec.unit ? ` ${spec.unit}` : ''} in ${spec.periods?.[0] || 'the first period'}, the minimum for ranking by percentage change.`;
  return { rows, up, down, n, byPct, left: rows.length - pool.length, empty };
}
// A value axis from x1 to x2: linear from zero, or log in whole decades (zeros sit at its start).
function changeScale(values, log, x1, x2) {
  if (log) {
    const pos = values.filter((v) => v > 0);
    let lo = 10 ** Math.floor(Math.log10(pos.length ? Math.min(...pos) : 1)), hi = 10 ** Math.ceil(Math.log10(pos.length ? Math.max(...pos) : 10));
    if (hi <= lo) hi = lo * 10;
    // Zeros (a country with none in one period) get their own "0" position before the first decade.
    const zero = values.some((v) => v <= 0), z = zero ? Math.min(28, Math.abs(x2 - x1) / 8) * Math.sign(x2 - x1) : 0, a = x1 + z;
    const L = Math.log10(lo), H = Math.log10(hi), ticks = zero ? [0] : [];
    for (let p = L; p <= H + 1e-9; p++) ticks.push(10 ** p);
    return { f: (v) => (v <= 0 ? x1 : a + ((Math.log10(Math.max(v, lo)) - L) / (H - L)) * (x2 - a)), ticks, lo, log: true, zero };
  }
  const t = niceTicks(0, Math.max(...values, 0) || 1, 4), top = t.ticks.at(-1);
  return { f: (v) => x1 + (Math.max(v, 0) / top) * (x2 - x1), ticks: t.ticks, lo: 0 };
}
const pctText = (r) => { if (r.pct == null) return 'new'; const a = Math.abs(r.pct) * 100; return `${r.pct > 0 ? '+' : r.pct < 0 ? '−' : ''}${a < 10 ? a.toFixed(1) : Math.round(a)}%`; };
// Small amounts keep enough decimals to show (0.03 GW, not 0 GW); axis ticks below 1 likewise (0.01, 0.1).
const smallValue = (v) => { const a = Math.abs(v); return formatValue(v, a === 0 || a >= 1 ? undefined : a >= 0.1 ? 1 : 2); };
const tickValue = (t) => (t > 0 && t < 1 ? formatValue(t, Math.ceil(-Math.log10(t) - 1e-9)) : formatValue(t));
function changeLabel(spec, r) { return `${r.change > 0 ? '+' : r.change < 0 ? '−' : ''}${smallValue(Math.abs(r.change))}${spec.unit ? ` ${spec.unit}` : ''} (${pctText(r)})`; }
function changeAxis(sc, x1, x2, y, yTop, spec) {
  return sc.ticks.map((t) => `<line x1="${r1(sc.f(t))}" x2="${r1(sc.f(t))}" y1="${r1(yTop)}" y2="${r1(y)}" stroke="#E4EAEC" stroke-width="1"/><text class="t-axis" x="${r1(sc.f(t))}" y="${r1(y + 20)}" text-anchor="middle">${esc(tickValue(t))}</text>`).join('');
}
function changePlot(spec, x0, y0, w) {
  const set = changeSet(spec), view = spec.changeView || 'arrows', unitText = spec.unit ? ` ${spec.unit}` : '';
  const regions = [], index = [], bands = [];
  const hoverOf = () => ({ regions, rowIndex: (i) => index[i], band: (i) => bands[i] });
  // Values (Options → Show values) are small labels beside each mark, in the mark's colour.
  const values = !!spec.showValues, vfs = 13, valueText = (r) => `${r.change > 0 ? '+' : r.change < 0 ? '−' : ''}${smallValue(Math.abs(r.change))}${spec.unit ? ` ${spec.unit}` : ''}`;
  const vlabel = (x, y, t, anchor, colour) => `<text class="t-value" data-v="1" x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}" style="font-size:${vfs}px;fill:${darken(colour, 0.15)}">${esc(t)}</text>`;
  const moreText = (list, shown, verb) => { const rest = list.slice(shown.length); if (!rest.length) return ''; const sum = rest.reduce((t, r) => t + r.change, 0);
    return `${rest.length} more ${rest.length === 1 ? 'country' : 'countries'} ${verb}, ${sum > 0 ? '+' : '−'}${smallValue(Math.abs(sum))}${unitText} in all`; };
  const linTicks = (max) => niceTicks(0, max || 1, 4).ticks;
  if (view === 'scatter') {
    // Change (default): each country's size in the first period across (log, as sizes span 0.01–1,000+)
    // and its change up and down on a linear scale around zero. Levels: both periods on log scales.
    const pts = set.rows, side = Math.min(w - 90, 640), left = x0 + 74, top = y0 + 10, right = left + side, bottom = top + Math.round(side * (spec.scale === 'levels' ? 1 : 0.72));
    let svg = '', yOf, sx;
    const fmtV = tickValue;
    if (spec.scale === 'levels') {
      const all = pts.flatMap((r) => [r.a, r.b]); sx = changeScale(all, true, left, right); const sy = changeScale(all, true, bottom, top); yOf = (r) => sy.f(r.b);
      svg += sy.ticks.map((t) => `<line x1="${left}" x2="${right}" y1="${r1(sy.f(t))}" y2="${r1(sy.f(t))}" stroke="#E4EAEC"/><text class="t-axis" x="${left - 8}" y="${r1(sy.f(t) + 5)}" text-anchor="end">${esc(fmtV(t))}</text>`).join('');
      const d0 = sx.lo, d1 = sx.ticks.at(-1);
      svg += `<line x1="${r1(sx.f(d0))}" y1="${r1(sy.f(d0))}" x2="${r1(sx.f(d1))}" y2="${r1(sy.f(d1))}" stroke="#6E8C91" stroke-width="1.5" stroke-dasharray="6 4"/>`
        + `<text class="t-axis-title" transform="translate(${x0 + 14},${r1((top + bottom) / 2)}) rotate(-90)" text-anchor="middle">${esc(spec.periods?.[1] || '')}${esc(unitText)}</text>`;
    } else {
      sx = changeScale(pts.map((r) => r.a), true, left, right);
      const lo = Math.min(0, ...pts.map((r) => r.change)), hi = Math.max(0, ...pts.map((r) => r.change)), t = niceTicks(lo, hi, 5);
      const yLo = t.ticks[0], yHi = t.ticks.at(-1), yv = (v) => bottom - ((v - yLo) / ((yHi - yLo) || 1)) * (bottom - top); yOf = (r) => yv(r.change);
      svg += t.ticks.map((v) => `<line x1="${left}" x2="${right}" y1="${r1(yv(v))}" y2="${r1(yv(v))}" stroke="${v === 0 ? '#6E8C91' : '#E4EAEC'}"${v === 0 ? ' stroke-width="1.5"' : ''}/><text class="t-axis" x="${left - 8}" y="${r1(yv(v) + 5)}" text-anchor="end">${esc(`${v > 0 ? '+' : v < 0 ? '−' : ''}${fmtV(Math.abs(v))}`)}</text>`).join('')
        + `<text class="t-axis-title" transform="translate(${x0 + 14},${r1((top + bottom) / 2)}) rotate(-90)" text-anchor="middle">${esc(`Change${unitText}`)}</text>`;
    }
    svg += sx.ticks.map((t) => `<line x1="${r1(sx.f(t))}" x2="${r1(sx.f(t))}" y1="${top}" y2="${bottom}" stroke="#E4EAEC"/><text class="t-axis" x="${r1(sx.f(t))}" y="${bottom + 20}" text-anchor="middle">${esc(fmtV(t))}</text>`).join('')
      + `<text class="t-axis-title" x="${r1((left + right) / 2)}" y="${bottom + 44}" text-anchor="middle">${esc(spec.periods?.[0] || '')}${esc(unitText)} (log scale)</text>`;
    // The largest changes each way are named; smaller points are drawn first so named ones sit on top.
    // Names go on the largest changes; on log scales also on the largest relative changes (furthest from
    // the diagonal), which the capacity numbers alone don't show.
    const ratio = (r) => (r.a > 0 && r.b > 0 ? Math.abs(Math.log(r.b / r.a)) : 0);
    const furthest = (sign) => [...pts].filter((r) => Math.sign(r.change) === sign && ratio(r) > 0).sort((p, q) => ratio(q) - ratio(p)).slice(0, 3);
    const far = spec.scale === 'levels' ? [...furthest(1), ...furthest(-1)] : [];
    const named = new Set([...set.up.slice(0, spec.scale === 'levels' ? 5 : 6), ...set.down.slice(0, spec.scale === 'levels' ? 5 : 6), ...far].map((r) => r.i)), boxes = [], cands = [];
    [...pts].sort((a, b) => Math.abs(a.change) - Math.abs(b.change) || ratio(a) - ratio(b)).forEach((r) => {
      const cx = r1(sx.f(r.a)), cy = r1(yOf(r)), c = r.change > 0 ? CHANGE_COLOURS.up : r.change < 0 ? CHANGE_COLOURS.down : CHANGE_COLOURS.flat;
      const hollow = r.a <= 0 || (spec.scale === 'levels' && r.b <= 0);
      svg += `<circle cx="${cx}" cy="${cy}" r="5" fill="${hollow ? '#fff' : c}" fill-opacity="${hollow ? 1 : 0.85}" stroke="${hollow ? c : '#fff'}" stroke-width="${hollow ? 2 : 1}"/>`;
      regions.push({ x: cx - 7, y: cy - 7, w: 14, h: 14 }); index.push(r.i); bands.push({ x: cx - 7, y: cy - 7, w: 14, h: 14 });
      if (named.has(r.i)) cands.push([r, cx, cy]);
    });
    // On log scales, countries with none in one period sit on the zero row or column. A short count
    // says what they are; it is placed first, clear of every point, and country names then avoid it.
    if (spec.scale === 'levels') {
      const halo = 'paint-order:stroke;stroke:#fff;stroke-width:3px;font-size:13px;font-weight:600';
      const dots = pts.map((r) => ({ x: sx.f(r.a), y: yOf(r) })), hits = (b) => boxes.some((o) => o.x1 < b.x2 && b.x1 < o.x2 && o.y1 < b.y2 && b.y1 < o.y2)
        || dots.some((d) => d.x + 6 > b.x1 && d.x - 6 < b.x2 && d.y + 6 > b.y1 && d.y - 6 < b.y2);
      const place = (text, colour, spots) => {
        const tw = textWidth(text, 13, 600), inside = spots.map(([x, y, anchor]) => { const x1 = anchor === 'end' ? x - tw : x; return { x, y, anchor, box: { x1: x1 - 2, x2: x1 + tw + 2, y1: y - 12, y2: y + 4 } }; })
          .filter((c) => c.box.x1 >= left - 30 && c.box.x2 <= right + 4);
        // With no clear spot the count is left out of the plot; the footnote always gives it.
        const pick = inside.find((c) => !hits(c.box));
        if (!pick) return; boxes.push(pick.box);
        svg += `<text class="t-value" x="${r1(pick.x)}" y="${r1(pick.y)}"${pick.anchor === 'end' ? ' text-anchor="end"' : ''} style="${halo};fill:${darken(colour, 0.15)}">${esc(text)}</text>`;
      };
      const gone = pts.filter((r) => r.a > 0 && r.b <= 0), fresh = pts.filter((r) => r.a <= 0 && r.b > 0);
      if (gone.length) { const xs = gone.map((r) => sx.f(r.a)), x1 = Math.min(...xs), x2 = Math.max(...xs);
        place(`Went to zero (${gone.length.toLocaleString('en-US')})`, CHANGE_COLOURS.down,
          [[x2 + 12, bottom + 4.5, 'start'], [x1 - 12, bottom + 4.5, 'end'], [right - 4, bottom - 12, 'end'], [x2, bottom - 12, 'end'], [x1, bottom - 12, 'start']]); }
      if (fresh.length) { const ys = fresh.map((r) => yOf(r)), cx0 = sx.f(0), yT = Math.min(...ys), yB = Math.max(...ys);
        place(`New (${fresh.length.toLocaleString('en-US')})`, CHANGE_COLOURS.up,
          [[cx0 - 6, yT - 12, 'start'], [cx0 - 6, yB + 20, 'start'], [cx0 + 12, (yT + yB) / 2 + 4.5, 'start'], [cx0 + 12, top + 14, 'start']]); }
    }
    // Names go on the largest changes first, so a smaller neighbour never crowds out a bigger one.
    // Each name tries the right of its dot, then the left; it is skipped if both would cover another
    // name, a count label or another country's dot.
    const allDots = pts.map((r) => ({ i: r.i, x: sx.f(r.a), y: yOf(r) }));
    cands.reverse().forEach(([r, cx, cy]) => {
      const t = values ? `${r.label} ${valueText(r)}` : r.label, tw = textWidth(t, 14, 600);
      const free = (box) => !boxes.some((b) => b.x1 < box.x2 && box.x1 < b.x2 && b.y1 < box.y2 && box.y1 < b.y2)
        && !allDots.some((d) => d.i !== r.i && d.x + 5 > box.x1 && d.x - 5 < box.x2 && d.y + 5 > box.y1 && d.y - 5 < box.y2);
      const spot = [cx + 8, cx - 8 - tw].filter((bx) => bx >= left - 30 && bx + tw <= right + 4).map((bx) => ({ bx, box: { x1: bx - 2, x2: bx + tw + 2, y1: cy - 12, y2: cy + 4 } })).find((c) => free(c.box));
      if (spot) { boxes.push(spot.box); svg += `<text class="t-value" x="${r1(spot.bx)}" y="${cy + 1}" style="font-size:14px;font-weight:600;paint-order:stroke;stroke:#fff;stroke-width:3px">${esc(t)}</text>`; }
    });
    return { height: bottom - y0 + 54, svg, hover: { ...hoverOf(), band: undefined, ring: (i) => ({ x: regions[i].x + 7, y: regions[i].y + 7, r: 8 }) } };
  }
  if (view === 'bars') {
    // Net change bars: the largest increases above the largest decreases, gains right of zero.
    const ups = set.up.slice(0, set.n), downs = set.down.slice(0, set.n), list = [...ups, ...downs], rowH = 28, gap = downs.length && ups.length ? 34 : 0, head = 26;
    const labelW = Math.min(190, Math.max(...list.map((r) => textWidth(r.label, 16)), 60) + 14);
    const posW = values ? Math.max(0, ...ups.map((r) => textWidth(valueText(r), vfs, 600))) + 10 : 6, negW = values ? Math.max(0, ...downs.map((r) => textWidth(valueText(r), vfs, 600))) + 10 : 6;
    const maxUp = Math.max(0, ...ups.map((r) => r.change)), maxDown = Math.max(0, ...downs.map((r) => -r.change)), span = (maxUp + maxDown) || 1;
    const pw = Math.max(120, w - labelW - posW - negW), left = x0 + labelW + negW, zero = left + (maxDown / span) * pw;
    let y = y0, svg = '';
    const group = (title, items, colour, list) => {
      if (!items.length) return;
      svg += panelHead(spec, title, x0, y + 18); y += head;
      items.forEach((r) => {
        const cy = y + rowH / 2, bw = (Math.abs(r.change) / span) * pw, bx = r.change > 0 ? zero : zero - bw;
        svg += `<text class="t-axis" x="${r1(x0 + labelW - 10)}" y="${r1(cy + 5)}" text-anchor="end">${esc(truncate(r.label, 16, 400, BODY, labelW - 14))}</text>`
          + `<rect x="${r1(bx)}" y="${r1(cy - 9)}" width="${r1(Math.max(bw, 1))}" height="18" fill="${colour}"/>`
          + (values ? vlabel(r.change > 0 ? bx + bw + 6 : bx - 6, cy + 4.5, valueText(r), r.change > 0 ? 'start' : 'end', colour) : '');
        regions.push({ x: x0, y, w, h: rowH }); index.push(r.i); bands.push({ x: x0, y, w, h: rowH }); y += rowH;
      });
      const more = moreText(list, items, colour === CHANGE_COLOURS.up ? 'increased' : 'decreased');
      if (more) { svg += `<text class="t-axis" x="${r1(x0 + labelW)}" y="${r1(y + 16)}" style="font-size:14px;fill:#3A4A50">${esc(more)}</text>`; y += 24; }
    };
    const y1 = y0;
    group(set.byPct ? 'Largest increases (percentage)' : 'Largest increases', ups, CHANGE_COLOURS.up, set.up);
    if (gap) y += gap - head + 8;
    group(set.byPct ? 'Largest decreases (percentage)' : 'Largest decreases', downs, CHANGE_COLOURS.down, set.down);
    svg += `<line class="axis-zero" x1="${r1(zero)}" x2="${r1(zero)}" y1="${y1 + head}" y2="${r1(y)}"/>`;
    if (!list.length) svg += `<text class="t-axis" x="${x0}" y="${y0 + 24}">${esc(set.empty)}</text>`;
    return { height: Math.max(40, y - y0 + 6), svg, hover: hoverOf() };
  }
  // Arrows. Both periods (default): a grey dot for the first period, a coloured dot for the second and
  // an arrow between them, on one linear scale per panel that starts at zero. Change only: every arrow
  // starts at zero and its length is the change (decreases point left from zero).
  const cols = w >= 900 ? 2 : 1, gapX = 48, cw = cols === 2 ? (w - gapX) / 2 : w, mode = spec.scale === 'change' ? 'change' : 'levels', rowH = 28, head = 30;
  const panels = [['Increased', set.up, CHANGE_COLOURS.up, 'increased', 1], ['Decreased', set.down, CHANGE_COLOURS.down, 'decreased', -1]].filter(([, list]) => list.length);
  const changeText = (r) => `${r.change > 0 ? '+' : r.change < 0 ? '−' : ''}${smallValue(Math.abs(r.change))}${unitText}`;
  let svg = '', maxH = 0, keyH = 0;
  if (mode === 'levels' && panels.length) {
    const pa = spec.periods?.[0] || '', pb = spec.periods?.[1] || '', ky = y0 + 13; let kx = x0 + 6;
    svg += `<circle cx="${kx}" cy="${ky}" r="6" fill="${CHANGE_COLOURS.flat}"/><text class="t-axis" x="${kx + 12}" y="${ky + 5}">${esc(pa)}</text>`;
    kx += 12 + textWidth(pa, 16) + 22;
    panels.forEach(([, , colour], i) => { svg += `<circle cx="${kx + i * 15}" cy="${ky}" r="6" fill="${colour}"/>`; });
    svg += `<text class="t-axis" x="${kx + (panels.length - 1) * 15 + 12}" y="${ky + 5}">${esc(pb)}</text>`;
    keyH = 36; y0 += keyH;
  }
  let yRow = y0;
  if (!panels.length) svg += `<text class="t-axis" x="${x0}" y="${y0 + 24}">${esc(set.empty)}</text>`;
  panels.forEach(([title, list, colour, verb, sign], k) => {
    const shown = list.slice(0, set.n), px = cols === 2 ? x0 + k * (cw + gapX) : x0, py = cols === 2 ? y0 : yRow;
    const labelW = Math.min(170, Math.max(...shown.map((r) => textWidth(r.label, 16)), 60) + 14);
    const valW = values ? Math.max(...shown.map((r) => textWidth(changeText(r), vfs, 600))) + 14 : 14;
    const leftPad = mode === 'change' && sign < 0 ? valW : 0, rightPad = mode === 'change' && sign < 0 ? 14 : valW;
    const x1 = px + labelW + leftPad + (mode === 'levels' ? 8 : 0), x2 = px + cw - rightPad, plotTop = py + head, plotBottom = plotTop + shown.length * rowH;
    let f, axis;
    if (mode === 'change') {
      const ticks = linTicks(Math.max(...shown.map((r) => Math.abs(r.change)))), top = ticks.at(-1) || 1;
      f = (v) => (sign > 0 ? x1 + (Math.abs(v) / top) * (x2 - x1) : x2 - (Math.abs(v) / top) * (x2 - x1));
      axis = ticks.map((t) => `<line x1="${r1(f(t))}" x2="${r1(f(t))}" y1="${r1(plotTop)}" y2="${r1(plotBottom)}" stroke="#E4EAEC"/><text class="t-axis" x="${r1(f(t))}" y="${r1(plotBottom + 20)}" text-anchor="middle">${esc(`${t ? (sign > 0 ? '+' : '−') : ''}${tickValue(t)}`)}</text>`).join('');
    } else {
      const sc = changeScale(shown.flatMap((r) => [r.a, r.b]), false, x1, x2); f = sc.f; axis = changeAxis(sc, x1, x2, plotBottom, plotTop, spec);
    }
    // Under each axis: the unit, and when there are two panels, that each has its own scale.
    const key = `<text class="t-axis" x="${r1(x2)}" y="${r1(plotBottom + 42)}" text-anchor="end" style="font-size:13px;fill:#6E8C91">${esc(`${spec.unit || ''}${panels.length > 1 ? `${spec.unit ? ' · ' : ''}scale differs from the ${sign > 0 ? 'Decreased' : 'Increased'} panel` : ''}`)}</text>`;
    svg += panelHead(spec, title, px, py + 18, 16, `${title} (${list.length.toLocaleString('en-US')} ${list.length === 1 ? 'country' : 'countries'})`) + key + axis;
    shown.forEach((r, j) => {
      const cy = r1(plotTop + j * rowH + rowH / 2), name = `<text class="t-axis" x="${r1(px + labelW - 10)}" y="${r1(cy + 5)}" text-anchor="end">${esc(truncate(r.label, 16, 400, BODY, labelW - 14))}</text>`;
      if (mode === 'levels') {
        const xa = r1(f(r.a)), xb = r1(f(r.b)), dir = xb >= xa ? 1 : -1, gap = Math.abs(xb - xa), tail = xa + dir * 7, tip = xb - dir * 7;
        svg += name
          + (gap > 24 ? `<line x1="${r1(tail)}" x2="${r1(tip - dir * 8)}" y1="${cy}" y2="${cy}" stroke="#C9D3D6" stroke-width="4"/><path d="M${r1(tip)},${cy} L${r1(tip - dir * 10)},${r1(cy - 6)} L${r1(tip - dir * 10)},${r1(cy + 6)} Z" fill="#C9D3D6"/>` : '')
          + `<circle cx="${xa}" cy="${cy}" r="6" fill="${CHANGE_COLOURS.flat}"/><circle cx="${xb}" cy="${cy}" r="6" fill="${colour}"/>`
          + (values ? vlabel(Math.max(xa, xb) + 11, cy + 4.5, changeText(r), 'start', colour) : '');
      } else {
        const xa = r1(f(0)), xb = r1(f(r.change)), dir = xb >= xa ? 1 : -1, long = Math.abs(xb - xa) > 9;
        svg += name + (long ? `<line x1="${xa}" x2="${r1(xb - dir * 7)}" y1="${cy}" y2="${cy}" stroke="${colour}" stroke-width="2.5"/>` : '')
          + `<path d="M${xb},${cy} L${r1(xb - dir * 9)},${r1(cy - 5.5)} L${r1(xb - dir * 9)},${r1(cy + 5.5)} Z" fill="${colour}"/>`
          + (values ? vlabel(dir > 0 ? xb + 6 : xb - 6, cy + 4.5, changeText(r), dir > 0 ? 'start' : 'end', colour) : '');
      }
      regions.push({ x: px, y: cy - rowH / 2, w: cw, h: rowH }); index.push(r.i); bands.push({ x: px, y: cy - rowH / 2, w: cw, h: rowH });
    });
    const more = moreText(list, shown, verb);
    const h = head + shown.length * rowH + 48 + (more ? 22 : 0);
    if (more) svg += `<text class="t-axis" x="${r1(px + labelW)}" y="${r1(plotBottom + 64)}" style="font-size:14px;fill:#3A4A50">${esc(more)}</text>`;
    maxH = cols === 2 ? Math.max(maxH, h) : maxH + h + (k ? 18 : 0); yRow += h + 18;
  });
  return { height: Math.max(40, maxH + 8 + keyH), svg, hover: hoverOf() };
}

// Country rankings as a treemap: each place a tile sized by its value, the top N named and everyone
// else as one grey "Other" tile, one treemap per period (side by side for Both). With several
// statuses each tile is split by status. Tiles are laid out by the squarified algorithm (Bruls et
// al.), so they stay close to square and readable.
function squarify(items, x, y, w, h) {
  const total = items.reduce((t, a) => t + a.v, 0), out = [];
  if (!(total > 0) || w <= 0 || h <= 0) return out;
  let rest = items.filter((a) => a.v > 0).map((a) => ({ ...a, area: (a.v * w * h) / total })), rx = x, ry = y, rw = w, rh = h;
  const worst = (row, side) => { const s = row.reduce((t, a) => t + a.area, 0), mx = Math.max(...row.map((a) => a.area)), mn = Math.min(...row.map((a) => a.area)); return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn)); };
  while (rest.length) {
    const side = Math.min(rw, rh);
    let row = [rest[0]], wr = worst(row, side), i = 1;
    while (i < rest.length) { const next = [...row, rest[i]], nw = worst(next, side); if (nw > wr) break; row = next; wr = nw; i++; }
    const sum = row.reduce((t, a) => t + a.area, 0);
    if (i >= rest.length) row = rest; // the last row takes what is left, so rounding leaves no gap
    if (rw >= rh) { const cw = i >= rest.length ? rw : sum / rh; let yy = ry; const s2 = row.reduce((t, a) => t + a.area, 0);
      row.forEach((a) => { const hh = (a.area / s2) * rh; out.push({ ...a, x: rx, y: yy, w: cw, h: hh }); yy += hh; }); rx += cw; rw -= cw; }
    else { const ch = i >= rest.length ? rh : sum / rw; let xx = rx; const s2 = row.reduce((t, a) => t + a.area, 0);
      row.forEach((a) => { const ww = (a.area / s2) * rw; out.push({ ...a, x: xx, y: ry, w: ww, h: ch }); xx += ww; }); ry += ch; rh -= ch; }
    rest = rest.slice(i);
  }
  return out;
}
function rankTreemap(spec, choice, n) {
  const periods = choice === 'both' ? spec.ranking.periods : [spec.ranking.periods[choice]], place = spec.rankPlace || ['country', 'countries'];
  const series = spec.series?.length ? spec.series : ['value'], colors = seriesColors(series, spec.colorScheme || 'statuses');
  const unit = spec.rankNoun === 'capacity' ? spec.unit : '', tiles = [];
  const panels = periods.map((p) => {
    // The area's exact total (from the ranking), else rebuilt from the rounded cumulative share.
    const num = (x) => Number(x?.value) || 0, listed = p.items.reduce((t, x) => t + num(x), 0);
    const coverage = parseFloat(String(p.items.at(-1)?.cumulative ?? '').replace('%', '')) / 100;
    const total = Number.isFinite(p.total) && p.total > 0 ? Math.max(p.total, listed) : coverage > 0 ? listed / coverage : listed;
    const top = p.items.slice(0, n), others = p.items.length - top.length, otherV = p.items.slice(n).reduce((t, x) => t + num(x), 0);
    const tiny = total * 1e-4, gap = Math.max(0, total - listed), unassigned = gap > tiny ? gap : 0, restV = otherV + unassigned; // a rounding-sized gap is no unassigned capacity
    const list = top.map((x, k) => ({ label: x.country, v: num(x), values: x.values || { [series[0]]: num(x) }, rank: k + 1 }));
    // The remainder says what it holds: the places outside the top N, capacity not assigned to any
    // place (provinces and states), or both.
    const othersText = `${others} ${place[others === 1 ? 0 : 1]}`, noPlace = `not assigned to a ${place[0]}`;
    const restLabel = others > 0 && unassigned > tiny ? `Other ${othersText} + unassigned` : others > 0 ? `Other ${othersText}` : unassigned > tiny ? (spec.rankWithin ? `Not assigned to a ${place[0]}` : `Rest of ${spec.rankWithin || 'the world'}`) : '';
    if (restV > total * 1e-6 && restLabel) list.push({ label: restLabel, v: restV, other: true, otherV, unassigned, othersText, noPlace });
    return { name: p.label, list, total };
  });
  const tip = (i) => { const t = tiles[i]; if (!t) return '';
    const share = t.total ? `${formatValue((t.v / t.total) * 100, t.v / t.total < 0.01 ? 1 : 0)}%` : '';
    const parts = !t.other && series.length > 1 ? series.filter((s) => Number(t.values?.[s])).map((s) => `<div class="tip-row"><i style="background:${colors[s]}"></i><span>${esc(s)}</span><b>${formatValue(t.values[s])}${unit ? ' ' + esc(unit) : ''}</b></div>`).join('') : '';
    const split = t.other && t.otherV > 0 && t.unassigned > 0 ? [[`Other ${t.othersText}`, t.otherV], [t.noPlace.charAt(0).toUpperCase() + t.noPlace.slice(1), t.unassigned]].map(([k, v]) => `<div class="tip-row"><i style="background:#BECCCF"></i><span>${esc(k)}</span><b>${formatValue(v)}${unit ? ' ' + esc(unit) : ''}</b></div>`).join('') : '';
    return `<strong>${esc(t.label)}</strong>${t.period && periods.length > 1 ? `<div class="tip-row"><span class="tip-sub">${esc(t.period)}</span></div>` : ''}${parts}${split}<div class="tip-total">${t.other ? 'Together' : `Rank ${t.rank}`} <b>${formatValue(t.v)}${unit ? ' ' + esc(unit) : ''} · ${share}</b></div>`; };
  const noun = spec.rankNoun || 'capacity';
  return {
    ...spec, kind: 'treemap', treePanels: panels, treeTiles: tiles, series, colors, legendFromSeries: series.length > 1, topN: n, unit, tooltip: tip,
    title: String(spec.title).replaceAll('{n}', n),
    subtitle: [periods.map((p) => p.label).join(' and '), spec.ranking.subtitleTail, noun === 'capacity' && spec.unit].filter(Boolean).join(' · '),
    source: `${String(spec.source || '').replace(/Shares are of the .+? total in each period\./, '').replace(/\s{2,}/g, ' ').trim().replace(/\.?$/, '.')} Tile areas are shares of the ${spec.rankWithin || 'global'} total${periods.length > 1 ? ' in each period' : ''}.`,
    maxWidth: periods.length > 1 ? 1200 : 900,
    filename: `${spec.filename || 'gem-chart'}-top-${n}-treemap${periods.length > 1 ? '-both-periods' : `-${String(periods[0].label).toLowerCase().replace(/\s+/g, '-')}`}`,
  };
}
function treemapPlot(spec, x0, y0, w) {
  const panels = spec.treePanels || [], cols = panels.length > 1 && w >= 760 ? panels.length : 1, gapX = 28, cw = (w - gapX * (cols - 1)) / cols;
  const head = panels.length > 1 ? 30 : 0, H = Math.round(Math.min(560, Math.max(300, cw * (cols > 1 ? 0.95 : 0.62)))), tiles = spec.treeTiles || [];
  tiles.length = 0;
  const regions = [], bands = [], unit = spec.unit ? ` ${spec.unit}` : '', series = spec.series || [];
  let svg = '';
  panels.forEach((p, k) => {
    const px = x0 + (k % cols) * (cw + gapX), py = y0 + Math.floor(k / cols) * (H + head + 24);
    if (head) svg += panelHead(spec, p.name, px, py + 18, 16);
    squarify(p.list, px, py + head, cw, H).forEach((t) => {
      const i = tiles.length; tiles.push({ ...t, total: p.total, period: p.name });
      // One status: the leader in the full status colour, later ranks in lighter tints of it (up to 55%
      // lighter, so the last still differs from the grey "Other" tile).
      const top = Math.max(1, p.list.filter((x) => !x.other).length - 1), hue = spec.colors?.[series[0]] || '#7F142A';
      const base = t.other ? '#BECCCF' : series.length > 1 ? hue : lighten(hue, 0.55 * ((t.rank || 1) - 1) / top);
      if (!t.other && series.length > 1) {
        // Split by status along the tile's longer side, in pipeline order.
        const parts = series.filter((s) => Number(t.values?.[s]) > 0), sum = parts.reduce((a, s) => a + Number(t.values[s]), 0) || 1;
        let off = 0;
        parts.forEach((s) => { const f = Number(t.values[s]) / sum;
          svg += t.w >= t.h ? `<rect x="${r1(t.x + off * t.w)}" y="${r1(t.y)}" width="${r1(f * t.w)}" height="${r1(t.h)}" fill="${spec.colors[s]}"/>` : `<rect x="${r1(t.x)}" y="${r1(t.y + off * t.h)}" width="${r1(t.w)}" height="${r1(f * t.h)}" fill="${spec.colors[s]}"/>`; off += f; });
      } else svg += `<rect x="${r1(t.x)}" y="${r1(t.y)}" width="${r1(t.w)}" height="${r1(t.h)}" fill="${base}"/>`;
      svg += `<rect x="${r1(t.x)}" y="${r1(t.y)}" width="${r1(t.w)}" height="${r1(t.h)}" fill="none" stroke="#fff" stroke-width="2"/>`;
      // Name, then value and share, as far as the tile has room; text keeps a white or dark ink for contrast.
      const ink = t.other ? INK : series.length > 1 ? '#fff' : textOn(base), halo = series.length > 1 && !t.other ? ';paint-order:stroke;stroke:rgba(0,36,48,.55);stroke-width:3px' : '';
      const share = p.total ? `${formatValue((t.v / p.total) * 100, t.v / p.total < 0.01 ? 1 : 0)}%` : '', pad = 8;
      const size = t.w > 180 && t.h > 90 ? 18 : 15, line2 = `${formatValue(t.v)}${unit} · ${share}`;
      if (t.w > 44 && t.h > 24) {
        const name = truncate(t.label, size, 600, BODY, t.w - 2 * pad);
        // A name cut to a stub ("Sou…") says nothing: a tile shows a name whole or cut only lightly, else none (hover names it).
        const readable = name === t.label || name.length >= Math.min(8, t.label.length * 0.6);
        if (readable) svg += `<text x="${r1(t.x + pad)}" y="${r1(t.y + pad + size * 0.9)}" style="font-family:'${BODY}',sans-serif;font-size:${size}px;font-weight:600;fill:${ink}${halo}">${esc(name)}</text>`;
        if (!readable) { /* no name, so no figures either */ }
        else if (t.h > size + 30 && textWidth(line2, 14, 400) <= t.w - 2 * pad) svg += `<text x="${r1(t.x + pad)}" y="${r1(t.y + pad + size * 0.9 + 19)}" style="font-family:'${BODY}',sans-serif;font-size:14px;fill:${ink}${halo}">${esc(line2)}</text>`;
        else if (t.h > size + 30 && textWidth(share, 14, 400) <= t.w - 2 * pad) svg += `<text x="${r1(t.x + pad)}" y="${r1(t.y + pad + size * 0.9 + 19)}" style="font-family:'${BODY}',sans-serif;font-size:14px;fill:${ink}${halo}">${esc(share)}</text>`;
      }
      regions.push({ x: t.x, y: t.y, w: t.w, h: t.h }); bands.push({ x: t.x, y: t.y, w: t.w, h: t.h }); void i;
    });
  });
  const rowsN = Math.ceil(panels.length / cols);
  return { height: rowsN * (H + head) + (rowsN - 1) * 24 + 4, svg, hover: { regions, band: (i) => bands[i] } };
}

// Countries by status / by changes as a heatmap: one row per country, one column per period, shaded by
// the value. The shade runs from the palest teal to GEM teal, either against each country's own peak
// (so a small country's rise and fall shows as clearly as China's) or one scale for all countries.
// Empty cells stay light grey, apart from any value however small.
function heatmapPlot(spec, x0, y0, w) {
  const sets = spec.heatSets || {}, name = sets[spec.heatOf] ? spec.heatOf : Object.keys(sets)[0], all = sets[name] || { rows: [], cols: [], values: [] };
  const n = spec.heatTop === 'all' ? all.rows.length : Number(spec.heatTop) || 20;
  // The countries shown are those with the highest peak; Options then order them by year of peak
  // (earliest first, a diagonal of dark cells), by peak, by the latest period, or by name.
  const pick = all.rows.slice(0, n).map((r, i) => ({ r, v: all.values[i] })), peakOf = (v) => Math.max(0, ...v.map(Math.abs));
  const peakAt = (v) => v.findIndex((x) => Math.abs(x) === peakOf(v)), last = (v) => Math.abs(v.at(-1) || 0);
  const sorts = { peak: (a, b) => peakOf(b.v) - peakOf(a.v), latest: (a, b) => last(b.v) - last(a.v) || peakOf(b.v) - peakOf(a.v),
    peakYear: (a, b) => peakAt(a.v) - peakAt(b.v) || peakOf(b.v) - peakOf(a.v), alpha: () => 0 };
  pick.sort((a, b) => (sorts[spec.heatSort] || sorts.peakYear)(a, b) || a.r.localeCompare(b.r));
  const h = { rows: pick.map((p) => p.r), cols: all.cols, values: pick.map((p) => p.v) }, shared = spec.heatScale === 'shared', unit = spec.unit ? ` ${spec.unit}` : '';
  const regions = [], cells = spec.heatCells || []; cells.length = 0;
  // Cells shrink to fit the width (many half-years on a narrow screen), so the latest periods never clip.
  // Each country's peak sits beside its name, in a quieter grey, so the order and sizes read at a glance.
  const peakText = (v) => `${formatValue(peakOf(v), peakOf(v) >= 1 ? undefined : peakOf(v) >= 0.1 ? 1 : 2)}${unit}`;
  const valW = Math.max(0, ...h.values.map((v) => textWidth(peakText(v), 13, 600))) + 12;
  const nameW = Math.min(w < 600 ? 110 : 170, Math.max(50, ...h.rows.map((r) => textWidth(r, 15))) + 10), labelW = nameW + valW, left = x0 + labelW;
  const cw = Math.max(0.5, (w - labelW) / Math.max(1, h.cols.length)), ch = 24, keyH = 46;
  const max = Math.max(0, ...h.values.flat().map(Math.abs)), peaks = h.values.map((row) => Math.max(0, ...row.map(Math.abs)));
  const hue = '#016B83', empty = '#F4F5F6';
  const shade = (v, k) => { const top = shared ? max : peaks[k]; if (!v || !top) return empty; const f = Math.min(1, Math.abs(v) / top); return lighten(hue, 0.8 * (1 - f)); };
  let svg = '';
  // Key: a gradient from 0 to the peak (each country's own, or the largest value of all).
  const kx = x0, ky = y0 + 4, kw = Math.min(260, w * 0.4), steps = 24;
  for (let s = 0; s < steps; s++) svg += `<rect x="${r1(kx + (s * kw) / steps)}" y="${ky}" width="${r1(kw / steps + 0.5)}" height="12" fill="${lighten(hue, 0.8 * (1 - (s + 1) / steps))}"/>`;
  svg += `<rect x="${r1(kx + kw + 18)}" y="${ky}" width="18" height="12" fill="${empty}"/>`
    + `<text class="t-key" x="${r1(kx + kw + 42)}" y="${ky + 10}">None</text>`
    + `<text class="t-axis" x="${kx}" y="${ky + 32}" style="font-size:14px">${esc(shared ? `0${unit}` : 'Low')}</text>`
    + `<text class="t-axis" x="${r1(kx + kw)}" y="${ky + 32}" text-anchor="end" style="font-size:14px">${esc(shared ? `${formatValue(max)}${unit}` : 'Each country’s peak')}</text>`;
  const top = y0 + keyH;
  if (h.rows.length) svg += `<text class="t-key" x="${r1(left - 8)}" y="${r1(top - 6)}" text-anchor="end" style="fill:#6E8C91">Peak</text>`;
  h.rows.forEach((country, k) => {
    const y = top + k * ch;
    svg += `<text class="t-axis" x="${r1(left - valW - 4)}" y="${r1(y + ch / 2 + 5)}" text-anchor="end" style="font-size:15px">${esc(truncate(country, 15, 400, BODY, nameW - 8))}</text>`
      + `<text class="t-value" x="${r1(left - 8)}" y="${r1(y + ch / 2 + 4.5)}" text-anchor="end" style="fill:#6E8C91">${esc(peakText(h.values[k]))}</text>`;
    h.values[k].forEach((v, j) => {
      const x = left + j * cw;
      svg += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(cw)}" height="${ch}" fill="${shade(v, k)}" stroke="#fff" stroke-width="${cw > 10 ? 1.5 : cw > 4 ? 0.5 : 0}"/>`;
      cells.push({ country, period: h.cols[j], name, value: v }); regions.push({ x, y, w: cw, h: ch });
    });
  });
  // Period labels under the grid, thinned so they never overlap.
  const yb = top + h.rows.length * ch, need = Math.max(...h.cols.map((c) => textWidth(c, 15)), 1) + 10, step = Math.max(1, Math.ceil(need / cw));
  h.cols.forEach((c, j) => {
    if ((h.cols.length - 1 - j) % step) return; // always label the latest period
    if (j < h.cols.length - 1 && (h.cols.length - 1 - j) * cw < need) return; // too close to the end-aligned latest label
    // The latest label ends at the grid's right edge when centring it would run past the figure.
    const edge = j === h.cols.length - 1 && textWidth(c, 15) / 2 > cw / 2;
    svg += `<text class="t-axis" x="${r1(edge ? left + h.cols.length * cw : left + j * cw + cw / 2)}" y="${r1(yb + 20)}" text-anchor="${edge ? 'end' : 'middle'}" style="font-size:15px">${esc(c)}</text>`;
  });
  if (!h.rows.length) svg += `<text class="t-axis" x="${x0}" y="${top + 20}">No country has this in the periods shown.</text>`;
  return { height: yb - y0 + 30, svg, hover: { regions, band: (i) => regions[i] } };
}

const PLOTS = { heatmap: heatmapPlot, treemap: treemapPlot, 'country-change': changePlot, swarm: swarmPlot, grid: gridPlot, 'rank-table': rankTablePlot, 'rank-grid': rankGridPlot, lines: linePlot, bar: columnPlot, mixed: columnPlot, 'stacked-v': columnPlot, grouped: columnPlot, hbar: hbarPlot, 'stacked-h': hbarPlot };

// ---------- figure frame ----------

function svgStyle(fontCss = '') {
  return `<style>${fontCss}
.t-title{font-family:'${HEAD}',sans-serif;font-size:28px;font-weight:700;fill:${INK}}
.t-sub{font-family:'${HEAD}',sans-serif;font-size:18px;font-weight:400;fill:${INK}}
.t-source{font-family:'${HEAD}',sans-serif;font-size:14px;font-weight:400;fill:${INK}}
.t-axis{font-family:'${BODY}',sans-serif;font-size:16px;font-weight:400;fill:${INK}}
.t-axis-title{font-family:'${BODY}',sans-serif;font-size:16px;font-weight:600;fill:${INK}}
.t-label{font-family:'${BODY}',sans-serif;font-size:16px;font-weight:600;fill:${INK}}
.t-legend{font-family:'${BODY}',sans-serif;font-size:16px;font-weight:400;fill:${INK}}
.t-value{font-family:'${BODY}',sans-serif;font-size:13px;font-weight:600;fill:${INK}}
.t-key{font-family:'${BODY}',sans-serif;font-size:13px;font-weight:600;fill:${INK}}
.grid{stroke:${GRID};stroke-width:.5}
.axis-zero{stroke:${INK};stroke-width:1}
.legend-item.inactive{opacity:.3}
.legend-item.toggle{cursor:pointer}
</style>`;
}

export function buildFigure(spec, width, { exportMode = false, logoHref = LOGO_URL, fontCss = '' } = {}) {
  // GEM style guide: no outer margin (the page around the figure provides it); 32px between sections.
  const P = 0, inner = width - 2 * P;
  let y = P;
  let body = '';
  const editable = spec.editable && !exportMode, editTargets = [];
  if (!spec.hideTitle) {
    const titleLines = wrapText(spec.title, 28, 700, HEAD, inner);
    titleLines.forEach((line, i) => { body += `<text class="t-title" x="${P}" y="${y + 27 + i * 34}">${esc(line)}</text>`; });
    editTargets.push({ field: 'title', y: y - 2, h: titleLines.length * 34 + 6 });
    y += titleLines.length * 34;
  }
  if (spec.hideSubtitle) { /* left out */ } else if (spec.subtitle) {
    if (!spec.hideTitle) y += 8;
    const lines = wrapText(spec.subtitle, 18, 400, HEAD, inner);
    lines.forEach((line, i) => { body += `<text class="t-sub" x="${P}" y="${y + 19 + i * 26}">${esc(line)}</text>`; });
    editTargets.push({ field: 'subtitle', y: y - 2, h: lines.length * 26 + 6 });
    y += lines.length * 26;
  } else if (editable) {
    // Screen-only placeholder so a removed subtitle can be added back; never exported.
    if (!spec.hideTitle) y += 8;
    body += `<text class="t-sub" x="${P}" y="${y + 19}" style="fill:#9AA6AA">Click to add a subtitle</text>`;
    editTargets.push({ field: 'subtitle', y: y - 2, h: 32 });
    y += 26;
  }
  // Hidden categories stay (faded) on screen so they can be brought back; downloads leave them
  // out. Line charts carry their names as end labels, so their legend is a screen-only control.
  const legend = (spec.legend || []).filter((item) => !(exportMode && (item.inactive || spec.legendScreenOnly)));
  if (legend.length) {
    if (y > P) y += 22; // no gap above when the title and subtitle are hidden
    let lx = P, ly = y;
    legend.forEach((item) => {
      const text = item.label ?? item.name, tw = textWidth(text, 16), iw = (item.shape === 'line' || item.shape === 'dash' ? 22 : 17.6) + 4 + tw;
      if (lx > P && lx + iw > P + inner) { lx = P; ly += 28; }
      const swatch = item.shape === 'line' || item.shape === 'dash'
        ? `<line x1="${lx}" x2="${lx + 22}" y1="${ly + 9}" y2="${ly + 9}" stroke="${item.color}" stroke-width="3"${item.shape === 'dash' ? ' stroke-dasharray="6 4"' : ''}/>`
        : `<rect x="${lx}" y="${ly}" width="17.6" height="17.6" fill="${item.color}"/>`;
      const sx = item.shape === 'line' || item.shape === 'dash' ? 26 : 21.6;
      // Unit charts (beeswarm): the whole legend item switches its category on and off.
      const hits = editable && spec.kind === 'swarm'
        ? `<rect class="legend-toggle" data-series="${esc(item.name)}" x="${lx - 3}" y="${ly - 4}" width="${r1(sx + tw + 6)}" height="26"><title>${item.inactive ? 'Show' : 'Hide'} these units</title></rect>`
        : editable
        ? `<rect class="${item.ref ? 'legend-toggle' : 'legend-swatch'}" data-series="${esc(item.name)}" x="${lx - 3}" y="${ly - 4}" width="${sx + 1}" height="26"><title>${item.ref ? (item.inactive ? 'Show' : 'Hide') : `Change colour${spec.hideable ? ' or hide' : ''}`}</title></rect><rect class="legend-rename" data-field="legend" data-series="${esc(item.name)}" x="${r1(lx + sx - 3)}" y="${ly - 4}" width="${r1(tw + 7)}" height="26"><title>Click to rename</title></rect>`
        : '';
      body += `<g class="legend-item${item.inactive ? ' inactive' : ''}" data-series="${esc(item.name)}">${swatch}<text class="t-legend" x="${lx + sx}" y="${ly + 14}">${esc(text)}</text>${hits}</g>`;
      lx += iw + 16;
    });
    y = ly + 18;
  }
  if (y > P) y += 24;
  const plot = PLOTS[spec.kind]({ ...spec, _editable: editable, _export: exportMode }, P, y, inner);
  // "None" (or turning Show values off, or Hide values on a label) removes every value label,
  // including the ones a chart draws on its own (a single line's end value, bar totals).
  if (spec.noValues) plot.svg = plot.svg.replace(/<text\b[^>]*\bdata-v="1"[^>]*>[^<]*<\/text>/g, '');
  body += plot.svg;
  y += plot.height;
  // Footer: source and notes on the left, GEM logo on the right, top-aligned.
  y += 32;
  const logoH = 40, logoW = logoH * LOGO_RATIO;
  // With the logo beside the first line, the source wraps well clear of it (fonts can run wider
  // than measured).
  const sourceLines = wrapText(spec.source, 14, 400, HEAD, inner - logoW - 56);
  sourceLines.forEach((line, i) => { body += `<text class="t-source" x="${P}" y="${y + 14 + i * 20}">${esc(line)}</text>`; });
  editTargets.push({ field: 'source', y: y - 2, h: sourceLines.length * 20 + 6, w: inner - logoW - 16 });
  const footerH = Math.max(sourceLines.length * 20, logoH);
  // Source and logo share a top edge (the logo's top meets the first line's capitals).
  if (logoHref !== '') body += logoSvg(P + inner - logoW, y + 3, logoH);
  y += footerH + Math.max(P, 4);
  const height = Math.ceil(y);
  const hoverLayer = exportMode ? '' : `<g class="hover-layer" pointer-events="none"></g><g class="hit-layer">${plot.hover.regions.map((r, i) => `<rect class="hit" data-i="${i}" x="${r1(r.x)}" y="${r1(r.y)}" width="${r1(Math.max(r.w, 1))}" height="${r1(r.h)}" fill="transparent"/>`).join('')}</g>`;
  const editLayer = editable ? editTargets.map((t) => `<rect class="edit-target" data-field="${t.field}" x="${Math.max(0, P - 6)}" y="${r1(t.y)}" width="${r1(t.w ?? inner + 12)}" height="${r1(t.h)}"><title>Click to edit the ${t.field === 'source' ? 'source line' : t.field}</title></rect>`).join('') : '';
  const hatches = new Set();
  const paint = (s) => s.replace(/fill="hatch:#([0-9a-fA-F]{6})"/g, (m, hex) => { hatches.add(hex); return `fill="url(#gem-hatch-${hex})"`; })
    .replace(/(stroke|stop-color)="hatch:(#[0-9a-fA-F]{6})"/g, '$1="$2"').replace(/background:hatch:(#[0-9a-fA-F]{6})/g, 'background:$1');
  body = paint(body);
  const defs = hatches.size ? `<defs>${[...hatches].map((hex) => `<pattern id="gem-hatch-${hex}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="${lighten('#' + hex, 0.78)}"/><rect width="3" height="7" fill="#${hex}"/></pattern>`).join('')}</defs>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="gem-chart" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(spec.title)}">${defs}${svgStyle(fontCss)}<rect width="${width}" height="${height}" fill="#FFFFFF"/>${body}${hoverLayer}${editLayer}</svg>`;
  return { svg, width, height, hover: plot.hover };
}

// ---------- on-screen rendering ----------

const hiddenSeries = new Map(); // toggleKey -> Set of hidden series names
// Text the user typed over the automatic title/subtitle. Kept while the user stays on the
// same view (so it survives filter changes) and cleared when they move to another view.
const textOverrides = new Map(); // editKey -> { title?, subtitle? }

function withOverrides(spec) {
  const o = textOverrides.get(spec.editKey);
  return o ? { ...spec, ...o } : spec;
}

// Line / bar display for multi-series time charts, in the spirit of Ember's
// combined / stacked / separated options. Chosen per view and kept across filter changes.
const displayModes = new Map(); // editKey -> 'line' | 'separate' | 'stacked' | 'combined'
const gridLayouts = new Map(); // editKey -> { grid: boolean, scale: 'same' | 'independent' }
function gridState(spec) { return gridLayouts.get(spec.editKey) || { grid: false, scale: 'same' }; }
// Swapped status grids: bars side by side for a few periods, lines for longer series (or as chosen).
function swapChart(spec, layout) { return layout.swapChart || ((spec.swapped?.panels?.[0]?.rows?.length || 0) > 8 ? 'line' : 'bar'); }
function displayMode(spec) {
  let chosen = displayModes.get(spec.editKey) || spec.defaultMode || 'line';
  if (chosen === 'area' && !spec.allowArea) chosen = 'line'; // Area is offered on a few pages only
  const several = (spec.series || []).length > 1;
  if (['stacked', 'combined', 'shares'].includes(chosen) && (!several || spec.stackBlocked)) return 'separate';
  return chosen;
}
function applyDisplayMode(spec) {
  if (!spec.displayModes) return spec;
  const mode = displayMode(spec), several = spec.series.length > 1, layout = gridState(spec);
  // A fixed grid (Additions & retirements with several regions): one bar panel per region.
  if (spec.forceGrid) {
    // Status grids can swap: a panel per status (or change) with the regions side by side in each.
    const swap = !!(spec.swapped && layout.swap);
    if (swap) spec = { ...spec, ...spec.swapped };
    // Panels on their own scales say so, as readers otherwise assume shared axes.
    const own = spec.panels && layout.scale === 'independent' && typeof spec.subtitle === 'string';
    return { ...spec, kind: 'grid', displayMode: 'grid', gridChart: swap ? swapChart(spec, layout) : 'bar', gridScale: layout.scale, ...(own ? { subtitle: `${spec.subtitle} · Each ${swap ? 'panel' : 'region'} on its own scale` } : {}) };
  }
  // Grid: one panel per series; separate/stacked/combined do not apply.
  if (layout.grid && several) return { ...spec, kind: 'grid', displayMode: 'grid', gridChart: mode === 'line' || mode === 'area' ? 'line' : 'bar', area: mode === 'area', gridScale: layout.scale };
  if (mode === 'line') return { ...spec, displayMode: mode };
  if (mode === 'area') {
    // Area: one series filled; several stacked (nested places as remainders, as for stacked bars),
    // or, when they can't be stacked, each filled lightly under its own line.
    if (!several) return { ...spec, displayMode: 'area', area: true };
    if (spec.stackBlocked || spec.rows.some((r) => spec.series.some((x) => Number(r.values[x]) < 0))) return { ...spec, displayMode: 'area', area: 'overlap' };
    if (!spec.stack) return { ...spec, displayMode: 'area', area: 'stacked' };
    const st = spec.stack, baseColors = seriesColors(spec.series, spec.colorScheme);
    return { ...spec, displayMode: 'area', area: 'stacked', series: st.series, rows: st.rows, baseColors, stackInfo: st,
      colors: Object.fromEntries(st.series.map((name, j) => [name, baseColors[st.base[j]]])), source: st.note ? appendNote(spec.source, st.note) : spec.source };
  }
  let base = { ...spec, displayMode: mode, legendFromSeries: several };
  if (['stacked', 'combined', 'shares'].includes(mode) && spec.stack) {
    // Nested regions: stack the remainders ("Global excluding BRICS") so nothing is counted twice,
    // keeping each piece in its own region's colour.
    const st = spec.stack, baseColors = seriesColors(spec.series, spec.colorScheme);
    const colors = Object.fromEntries(st.series.map((name, j) => [name, baseColors[st.base[j]]]));
    const source = st.note ? appendNote(spec.source, st.note) : spec.source;
    base = { ...base, series: st.series, rows: st.rows, colors, baseColors, stackInfo: st, ...(mode !== 'combined' ? { source } : {}) };
    spec = base;
  }
  if (mode === 'separate') return { ...base, kind: 'grouped' };
  if (mode === 'stacked') return { ...base, kind: 'stacked-v' };
  if (mode === 'shares') {
    // 100% stacked: the subtitle's unit gives way to "Share of total (%)".
    const parts = String(spec.subtitle || '').split(' · ').filter((p) => p && p !== spec.unit);
    return { ...base, kind: 'stacked-v', percent: true, yDomain: [0, 100], yTitle: '%', unit: '%', subtitle: [...parts, 'Share of total (%)'].join(' · ') };
  }
  const rows = spec.rows.map((r) => ({ ...r, value: spec.series.reduce((t, s) => t + (Number(r.values[s]) || 0), 0) }));
  if (mode === 'combined') return { ...base, kind: 'bar', signed: true, barColor: PALETTE[0], rows, legendFromSeries: false, subtitle: spec.subtitle ? `${spec.subtitle} · Combined total` : 'Combined total' };
}
// Row options for ranked bar charts: hide named places (e.g. China and India, whose scale
// flattens everyone else) and keep only the top N, noting both in the figure itself.
const hiddenPlaces = new Map(); // editKey -> true when the exclusion is switched on
const joinNames = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const appendNote = (source, note) => (source ? `${source}${/[.]$/.test(source) ? '' : '.'} ${note}` : note);
function isPlace(label, name) { return label === name || String(label).startsWith(`${name} — `); }
function applyRowOptions(spec) {
  if (!spec.exclude && !spec.limit) return spec;
  let rows = spec.rows;
  const s = { ...spec };
  const hide = spec.exclude && hiddenPlaces.get(spec.editKey), names = spec.exclude ? joinNames(spec.exclude.names) : '';
  // When legend categories are switched off, rank by what is still shown and drop rows with none of it.
  let filtered = false;
  if (spec.sortByActive && spec.toggle && spec.series?.length) {
    const hidden = hiddenSeries.get(spec.toggleKey) || new Set();
    const active = spec.series.filter((x) => !hidden.has(x));
    if (active.length && active.length < spec.series.length) {
      filtered = true;
      const total = (r) => active.reduce((t, x) => t + Math.abs(Number(r.values[x]) || 0), 0); // retirements count as activity whichever way they are drawn
      rows = rows.map((r) => [r, total(r)]).filter(([, t]) => t > 0).sort((a, b) => b[1] - a[1]).map(([r]) => r);
    }
  }
  if (hide) {
    rows = rows.filter((r) => !spec.exclude.names.some((n) => isPlace(r.label, n)));
    s.subtitle = [spec.subtitle, `Excluding ${names}`].filter(Boolean).join(' · ');
  }
  let note = '';
  if (spec.limit && rows.length > spec.limit) {
    note = `Showing the top ${spec.limit} of ${rows.length} ${spec.limitNoun || 'rows'} by ${filtered ? 'activity in the categories shown' : 'total activity'}${hide ? `, excluding ${names}` : ''}.`;
    rows = rows.slice(0, spec.limit);
  } else if (hide) note = `${names} are excluded from the chart.`;
  // Retirements drawn as negative: the rows shown are still the most active overall, but they are
  // ordered by the right-hand side (development) first, then by retirements, so places with only
  // retirements sit at the bottom rather than among the developers.
  if (spec.sortByActive && spec.series?.length) {
    const hidden = hiddenSeries.get(spec.toggleKey) || new Set(), shown = spec.series.filter((x) => !hidden.has(x));
    const pos = (r) => shown.reduce((t, x) => t + Math.max(Number(r.values[x]) || 0, 0), 0), neg = (r) => shown.reduce((t, x) => t - Math.min(Number(r.values[x]) || 0, 0), 0);
    if (rows.some((r) => neg(r) > 0)) rows = rows.map((r, i) => [r, pos(r), neg(r), i]).sort((a, b) => b[1] - a[1] || b[2] - a[2] || a[3] - b[3]).map(([r]) => r);
  }
  s.rows = rows;
  if (note) s.source = appendNote(spec.source, note);
  return s;
}
function rowOptionControls(spec) {
  if (!spec.exclude || !spec.rows.some((r) => spec.exclude.names.some((n) => isPlace(r.label, n)))) return '';
  return `<div class="chart-display"><label class="chart-check"><input type="checkbox" data-exclude${hiddenPlaces.get(spec.editKey) ? ' checked' : ''}> ${esc(spec.exclude.label)}</label></div>`;
}

// Country rankings figure: how many countries to show (title template uses {n}).
const rankTopN = new Map(); // editKey -> n
const rankPeriod = new Map(); // editKey -> 'both' or the index of the one period to show
const rankShow = new Map(); // editKey -> 'table' | 'bars' | 'concentration' | 'treemap'
const rankNamed = new Map(); // editKey -> how many leading places Concentration names (0–3)
const rankLayout = new Map(); // editKey -> 'stacked' | 'grid' (Bars with several statuses)
const rankCanGrid = (spec) => (spec.ranking.periods[0]?.panels?.length || 0) > 1;
const rankAsGrid = (spec) => rankAsBars(spec) && rankCanGrid(spec) && rankLayout.get(spec.editKey) === 'grid';
const rankAsBars = (spec) => rankShow.get(spec.editKey) === 'bars';
function chosenPeriod(spec) {
  const choice = rankPeriod.get(spec.editKey), periods = spec.ranking.periods;
  if (periods.length > 1 && Number.isInteger(choice) && periods[choice]) return choice;
  // Bars open on the latest period; Both puts the two periods' rankings side by side (not in the
  // status grid, which already has a panel per status).
  if (choice === 'both' && periods.length > 1 && !rankAsGrid(spec)) return 'both';
  return rankAsBars(spec) || rankShow.get(spec.editKey) === 'treemap' ? periods.length - 1 : 'both';
}
// Bars: the top N countries as ranked horizontal bars, one segment per status, for one period. The
// source note says how much of the global total the countries left out hold.
function rankBars(spec, choice, n) {
  if (choice === 'both') {
    // Both periods: each period's own top N, side by side on one scale, so leaders and sizes compare.
    const series = spec.series?.length ? spec.series : ['value'], periods = spec.ranking.periods;
    const total = (x) => series.reduce((t, s) => t + (Number((x.values || { [series[0]]: x.value })[s]) || 0), 0);
    const panels = periods.map((p) => {
      const top = p.items.slice(0, n), others = p.items.length - top.length;
      const cum = parseFloat(String(top.at(-1)?.cumulative ?? '').replace('%', ''));
      return { name: p.label, series, rows: top.map((x) => ({ label: x.country, values: x.values || { [series[0]]: x.value } })),
        restNote: others > 0 && Number.isFinite(cum) ? `Other ${others} ${(spec.rankPlace || ['country', 'countries'])[others === 1 ? 0 : 1]}: ${formatValue(Math.max(0, 100 - cum), 0)}% of the ${spec.rankWithin || 'global'} total` : '' };
    });
    const noun = spec.rankNoun || 'capacity';
    return {
      ...spec, kind: 'rank-grid', series, rankPanels: panels, topN: n, legendFromSeries: series.length > 1,
      rankShared: Math.max(1e-9, ...periods.flatMap((p) => p.items.slice(0, n).map(total))),
      rows: panels.flatMap((p) => p.rows),
      title: String(spec.title).replaceAll('{n}', n),
      subtitle: [periods.map((p) => p.label).join(' and '), spec.ranking.subtitleTail, noun === 'capacity' && spec.unit].filter(Boolean).join(' · '),
      source: String(spec.source || '').replace(/Shares are of the .+? total in each period\./, '').replace(/\s{2,}/g, ' ').trim(),
      maxWidth: 1100,
      filename: `${spec.filename || 'gem-chart'}-top-${n}-bars-both-periods`,
    };
  }
  const period = spec.ranking.periods[choice], items = period.items, top = items.slice(0, n), rest = items.slice(n);
  // Same as the table's "Remaining" row: whatever the top N don't hold of the global total.
  const cum = parseFloat(String(top.at(-1)?.cumulative ?? '').replace('%', ''));
  const restShare = Number.isFinite(cum) ? Math.max(0, 1 - cum / 100) : rest.reduce((t, x) => t + (Number(x.shareNum) || 0), 0);
  const noun = spec.rankNoun || 'capacity';
  const restNote = rest.length && restShare > 0
    ? `The remaining ${formatValue(restShare * 100, restShare < 0.01 ? 1 : 0)}% of ${noun === 'capacity' ? 'capacity' : noun} is spread across ${rest.length} ${(spec.rankPlace || ['country', 'countries'])[rest.length === 1 ? 0 : 1]}${spec.rankWithin ? ` in ${spec.rankWithin}` : ''}.`
    : '';
  if (rankAsGrid(spec)) {
    // One panel per status, each its own top N on its own scale; no stacking, so nothing is split.
    // Panels follow the pipeline order the colors come from (Operating, Construction, …).
    const order = (SCHEME_ORDER[spec.colorScheme] || []).map((x) => x.toLowerCase()), at = (name) => { const i = order.indexOf(String(name).toLowerCase()); return i < 0 ? order.length : i; };
    const panels = [...period.panels].sort((a, b) => at(a.name) - at(b.name)).map((p) => {
      const cum = parseFloat(String(p.items[n - 1]?.cumulative ?? '').replace('%', '')), others = p.items.length - Math.min(n, p.items.length);
      return { name: p.name, rows: p.items.slice(0, n).map((x) => ({ label: x.country, values: { [p.name]: x.value } })), restNote: others > 0 && Number.isFinite(cum) ? `Other ${others} ${(spec.rankPlace || ['country', 'countries'])[others === 1 ? 0 : 1]}: ${formatValue(Math.max(0, 100 - cum), 0)}% of the ${spec.rankWithin || 'global'} total` : '' };
    });
    return {
      ...spec, kind: 'rank-grid', series: panels.map((p) => p.name), seriesBase: undefined, rankPanels: panels, topN: n,
      rows: panels.flatMap((p) => p.rows),
      title: String(spec.title).replaceAll('{n}', n),
      subtitle: [period.label, spec.ranking.subtitleTail, noun === 'capacity' && spec.unit, 'Each status on its own scale'].filter(Boolean).join(' · '),
      source: String(spec.source || '').replace(/Shares are of the .+? total in each period\./, '').replace(/“[^”]*” (is|are) calculated by subtracting[^.]*\./, '').replace(/\s{2,}/g, ' ').trim(),
      maxWidth: panels.length === 2 ? 1100 : 1280,
      filename: `${spec.filename || 'gem-chart'}-top-${n}-grid-${String(period.label).toLowerCase().replace(/\s+/g, '-')}`,
    };
  }
  const series = spec.series?.length ? spec.series : ['value'];
  const source = String(spec.source || '').replace(/Shares are of the .+? total in each period\./, restNote).replace(/\s{2,}/g, ' ').trim();
  return {
    ...spec, kind: 'stacked-h', series, topN: n,
    rows: top.map((x) => ({ label: x.country, values: x.values || { [series[0]]: x.value } })),
    title: String(spec.title).replaceAll('{n}', n),
    // Bars have no value axis, so the subtitle carries the unit.
    subtitle: [period.label, spec.ranking.subtitleTail, noun === 'capacity' && spec.unit].filter(Boolean).join(' · '),
    source, maxWidth: 860,
    filename: `${spec.filename || 'gem-chart'}-top-${n}-bars-${String(period.label).toLowerCase().replace(/\s+/g, '-')}`,
  };
}
// Concentration: one stacked column per period - the latest period's leaders named, the rest of
// each period's own top N, and everything else - with the top-N share in the title.
const CONC_COLORS = ['#016B83', '#FE4F2D', '#7F142A']; // guide: teal, orange, deep red
function rankConcentration(spec, n, k) {
  const periods = spec.ranking.periods, last = periods.at(-1), place = spec.rankPlace || ['country', 'countries'];
  const named = last.items.slice(0, k).map((x) => x.country);
  const restTop = `Rest of top ${n}`, restAll = `Rest of ${spec.rankWithin || 'the world'}`;
  const series = [...named, restTop, restAll];
  const num = (x) => Number(x?.value) || 0;
  const rows = periods.map((p) => {
    // The ranking shares use the full selected-area denominator. Reconstruct it from the listed
    // places' final cumulative share so unassigned province/state capacity remains in "Rest".
    const listed = p.items.reduce((t, x) => t + num(x), 0), coverage = parseFloat(String(p.items.at(-1)?.cumulative ?? '').replace('%', '')) / 100;
    const total = coverage > 0 ? listed / coverage : listed, top = p.items.slice(0, n), topSum = top.reduce((t, x) => t + num(x), 0);
    const byName = new Map(p.items.map((x) => [x.country, num(x)]));
    const namedVals = named.map((c) => byName.get(c) || 0), namedInTop = top.filter((x) => named.includes(x.country)).reduce((t, x) => t + num(x), 0);
    const namedOutside = namedVals.reduce((t, v) => t + v, 0) - namedInTop; // a leader today that was outside the earlier top N
    return { label: p.label, total, topShare: total ? topSum / total : 0,
      values: { ...Object.fromEntries(named.map((c, i) => [c, namedVals[i]])), [restTop]: topSum - namedInTop, [restAll]: Math.max(0, total - topSum - namedOutside) } };
  });
  const pct = (r) => `${Math.round(r.topShare * 100)}%`;
  const what = (String(spec.title).match(/ by (.+)$/) || [])[1] || 'capacity';
  const where = spec.rankWithin ? ` in ${spec.rankWithin}` : '';
  const title = rows.length > 1
    ? `${pct(rows.at(-1))} of ${what}${where} is in the top ${n} ${place[1]} in ${rows.at(-1).label}, compared to ${pct(rows[0])} in ${rows[0].label}`
    : `${pct(rows[0])} of ${what}${where} is in the top ${n} ${place[1]}, ${rows[0].label}`;
  const colors = { ...Object.fromEntries(named.map((c, i) => [c, CONC_COLORS[i]])), [restTop]: '#4A57A8', [restAll]: '#BECCCF' }; // guide: indigo, grey
  const unit = spec.rankNoun === 'capacity' ? spec.unit : '';
  const tip = (i) => { const r = rows[i]; if (!r) return '';
    return `<strong>${esc(r.label)}</strong>` + series.slice().reverse().map((s) => `<div class="tip-row"><i style="background:${colors[s]}"></i><span>${esc(s)}</span><b>${formatValue(r.values[s])}${unit ? ' ' + esc(unit) : ''} (${r.total ? Math.round(r.values[s] / r.total * 100) : 0}%)</b></div>`).join('')
      + `<div class="tip-total">Top ${n} share <b>${pct(r)}</b></div>`; };
  return {
    ...spec, kind: 'stacked-v', series, colors, legendFromSeries: true, rows, topN: n, unit,
    title, subtitle: [`${what.charAt(0).toUpperCase()}${what.slice(1)}${where} by ${place[0]}`, spec.ranking.subtitleTail, unit].filter(Boolean).join(' · '),
    source: `${String(spec.source || '').replace(/Shares are of the .+? total in each period\./, '').replace(/\s{2,}/g, ' ').trim().replace(/\.?$/, '.')} The top ${n} are ranked separately in each period.`,
    tooltip: tip, maxWidth: 760, plotHeight: 420, maxBarWidth: 210, // two wide columns, as in GEM's report figures
    filename: `${spec.filename || 'gem-chart'}-top-${n}-concentration`,
  };
}
function applyRanking(spec) {
  if (spec.kind !== 'rank-table') return spec;
  if (rankShow.get(spec.editKey) === 'concentration') {
    const n = Math.min(rankTopN.get(spec.editKey) || spec.defaultTop || 10, Math.max(1, ...spec.ranking.periods.map((p) => p.items.length)));
    return rankConcentration(spec, n, Math.min(n - 1, rankNamed.get(spec.editKey) ?? 2));
  }
  const choice = chosenPeriod(spec);
  if (rankShow.get(spec.editKey) === 'treemap') {
    const lengths = (choice === 'both' ? spec.ranking.periods : [spec.ranking.periods[choice]]).map((p) => p.items.length);
    return rankTreemap(spec, choice, Math.min(rankTopN.get(spec.editKey) || spec.defaultTop || 10, Math.max(1, ...lengths)));
  }
  if (rankAsBars(spec)) {
    const lengths = (choice === 'both' ? spec.ranking.periods : [spec.ranking.periods[choice]]).map((p) => p.items.length);
    const n = Math.min(rankTopN.get(spec.editKey) || spec.defaultTop || 10, Math.max(1, ...lengths));
    return rankBars(spec, choice, n);
  }
  const periods = choice === 'both' ? spec.ranking.periods : [spec.ranking.periods[choice]];
  const longest = Math.max(1, ...periods.map((p) => p.items.length));
  const n = Math.min(rankTopN.get(spec.editKey) || spec.defaultTop || 10, longest);
  const out = { ...spec, ranking: { ...spec.ranking, periods }, topN: n, title: String(spec.title).replaceAll('{n}', n), filename: `${spec.filename || 'gem-chart'}-top-${n}` };
  if (choice !== 'both') {
    const label = periods[0].label;
    out.subtitle = [label, spec.ranking.subtitleTail].filter(Boolean).join(' · ');
    out.filename += `-${String(label).toLowerCase().replace(/\s+/g, '-')}`;
    out.maxWidth = 760; // one table reads better compact than stretched across the page
    if (out.source) out.source = out.source.replace(/Shares are of the (.+?) total in each period\./, 'Shares are of the $1 total.');
  }
  return out;
}
function rankControls(spec) {
  if (spec.kind !== 'rank-table') return '';
  const n = rankTopN.get(spec.editKey) || spec.defaultTop || 10, choice = chosenPeriod(spec), periods = spec.ranking.periods;
  const bars = rankAsBars(spec), conc = rankShow.get(spec.editKey) === 'concentration', tree = rankShow.get(spec.editKey) === 'treemap';
  let html = `<div class="chart-display"><span class="chart-display-label">Show as</span><div class="chart-seg"><button type="button" data-rankshow="table" class="${bars || conc || tree ? '' : 'active'}">Table</button><button type="button" data-rankshow="bars" class="${bars ? 'active' : ''}">Bars</button><button type="button" data-rankshow="concentration" class="${conc ? 'active' : ''}">Concentration</button><button type="button" data-rankshow="treemap" class="${tree ? 'active' : ''}">Treemap</button></div><span class="chart-display-label">Show top</span><div class="chart-seg">${(spec.topOptions || [5, 10, 15, 20, 25]).map((k) => `<button type="button" data-top="${k}" class="${k === n ? 'active' : ''}">${k}</button>`).join('')}</div>`;
  if (conc) {
    const k = rankNamed.get(spec.editKey) ?? 2;
    html += `<span class="chart-display-label">Name</span><div class="chart-seg">${[0, 1, 2, 3].map((v) => `<button type="button" data-ranknamed="${v}" class="${v === k ? 'active' : ''}">${v}</button>`).join('')}</div>`;
    return `${html}</div>`;
  }
  if (bars && rankCanGrid(spec)) {
    const grid = rankLayout.get(spec.editKey) === 'grid';
    html += `<span class="chart-display-label">Layout</span><div class="chart-seg"><button type="button" data-ranklayout="stacked" class="${grid ? '' : 'active'}">Stacked</button><button type="button" data-ranklayout="grid" class="${grid ? 'active' : ''}">Grid</button></div>`;
  }
  if (periods.length > 1) {
    html += `<span class="chart-display-label">Periods</span><div class="chart-seg">${bars && rankAsGrid(spec) ? '' : `<button type="button" data-period="both" class="${choice === 'both' ? 'active' : ''}">Both</button>`}${periods.map((p, i) => `<button type="button" data-period="${i}" class="${choice === i ? 'active' : ''}">${esc(p.label)}</button>`).join('')}</div>`;
  }
  return `${html}</div>`;
}

// Figure options per view: value labels, a lighter latest period, and retirements drawn below zero.
const figureOptions = new Map(); // editKey -> { values, highlight, partial, negative }
const xLabelOverrides = new Map(); // editKey -> { original x-axis label: shown label }
const axisPrefs = new Map(); // editKey -> { y: 'show' | 'hide', x: 'hide' }
const measureHidden = new Map(); // editKey -> Set of hidden measures ('Added', 'Retired', 'Net change')
const valueFormats = new Map(); // editKey -> { prefix, suffix, decimals }
const AXIS_KINDS = new Set(['lines', 'bar', 'grouped', 'stacked-v', 'mixed', 'grid']);
const VALUE_KINDS = new Set(['lines', 'bar', 'grouped', 'stacked-v', 'grid', 'mixed', 'country-change']);
function retirementTargets(spec) {
  const r = spec.retirementSeries;
  return r === 'all' || r === 'bar' || (Array.isArray(r) && r.length) ? r : null;
}
// Age profiles: fold every band from a given age upward into one "41+" or "51+" bar.
function collapseAges(rows, from) {
  const lower = (r) => parseInt(String(r.label), 10);
  const old = rows.filter((r) => lower(r) >= from);
  if (!old.length) return rows;
  const values = {};
  old.forEach((r) => Object.entries(r.values || {}).forEach(([k, v]) => { values[k] = (values[k] || 0) + (Number(v) || 0); }));
  return [...rows.filter((r) => !(lower(r) >= from)), { ...old[0], label: `${from}+`, values }];
}
function remainderChoice(spec, o) {
  if (!spec.remainderPanels) return 'total';
  const v = o.remainder === true ? 'excl' : o.remainder || 'total';
  return v === 'both' && !spec.remainderBoth ? 'total' : v;
}
// A figure's options, with its own defaults underneath: valuesDefault turns "Show values" on with
// that labelling (e.g. 'ends') until the user changes it.
function figOpts(spec) {
  return { ...(spec.valuesDefault ? { values: true, which: spec.valuesDefault } : {}), ...(figureOptions.get(spec.editKey) || {}) };
}
function applyFigureOptions(spec) {
  const o = figOpts(spec);
  // Region grids with nested regions can show the larger region without the smaller ones.
  // Show <larger region> as: Total (the region as picked), Excluding (its remainder, so panels add
  // up) or Both (the remainder in its own panel beside the total).
  const rem = remainderChoice(spec, o);
  if (rem === 'excl') spec = { ...spec, panels: spec.remainderPanels };
  else if (rem === 'both') spec = { ...spec, panels: spec.remainderBoth };
  if (spec.withFlagAge && o.flagAge && Number(o.flagAge) !== spec.flagAge) spec = { ...spec, ...spec.withFlagAge(Number(o.flagAge)) };
  if (spec.ageBands && o.ageGroup) {
    const from = Number(o.ageGroup);
    spec = { ...spec, rows: collapseAges(spec.rows, from), ...(spec.panels ? { panels: spec.panels.map((p) => ({ ...p, rows: collapseAges(p.rows, from) })) } : {}) };
  }
  const s = { ...spec, noTotals: !!spec.noTotals || !!o.hideTotals, paris: o.paris ?? !!spec.parisDefault, hideLegend: !!o.hideLegend, hideTitle: !!o.hideTitle, hideSubtitle: !!o.hideSubtitle, noValues: !!o.hideAll, showValues: !!o.values && !o.hideAll, valueWhich: o.which || 'auto', stackLabels: o.stackLabels || 'totals', highlightLatest: !!o.highlight && !o.partial && !!spec.timeSeries, partialLatest: !!o.partial && !!spec.timeSeries, axisPrefs: axisPrefs.get(spec.editKey) || {}, valueFormat: valueFormats.get(spec.editKey) || {} };
  // A figure's own choices (spec.optionSelects: [{ key, label, choices, value }]) land on the spec.
  (spec.optionSelects || []).forEach((d) => { s[d.key] = d.onChange ? d.value : o[d.key] ?? d.value; });
  // A source note that follows those choices, so a downloaded figure describes itself.
  if (spec.sourceWith) s.source = spec.sourceWith(s);
  const cutAny = () => { if (!s.rows?.length || !['stacked-h', 'hbar'].includes(s.kind)) return true; const ss = s.activeSeries || s.series || [];
    return barCuts(s, s.rows.map((r) => (s.kind === 'stacked-h' ? ss.reduce((t, x) => t + Math.max(Number(r.values?.[x]) || 0, 0), 0) : Math.abs(Number(r.value) || 0)))).cut.size > 0; };
  if (s.outliers === 'break' && s.source && !/cut short/.test(s.source) && cutAny()) s.source = `${String(s.source).replace(/\.?\s*$/, '.')} Bars cut short (//) are not to scale; their labels give the full values.`;
  if (o.hideHollow) { s.hollow = undefined; if (spec.hollowSource) s.source = spec.hollowSource; }
  // Rows marked hatched (permits known only by year) can be left out (Options): bars, panels and
  // hollow points go, and the note says what was left out.
  if (spec.hatchedOption && s[spec.hatchedOption.key] === 'omit') {
    const keep = (rows) => (rows || []).filter((r) => !r.hatched);
    s.rows = keep(s.rows); if (s.panels) s.panels = s.panels.map((p) => ({ ...p, rows: keep(p.rows) }));
    s.hollow = undefined;
    if (spec.hatchedOption.note && spec.hatchedOption.omitNote) s.source = String(s.source || '').replace(spec.hatchedOption.note, spec.hatchedOption.omitNote);
  }
  // Retirements are shown as positive by default whatever sign the data carries; the toggle
  // draws them below zero.
  const target = retirementTargets(spec), sign = o.negative ? -1 : 1;
  if (target === 'bar') {
    s.rows = s.rows.map((r) => ({ ...r, value: sign * Math.abs(Number(r.value) || 0) }));
    s.signed = true;
  } else if (target) {
    const flip = (values) => Object.fromEntries(Object.entries(values).map(([key, v]) => [key, target === 'all' || target.includes(key) ? sign * Math.abs(Number(v) || 0) : v]));
    s.rows = s.rows.map((r) => ({ ...r, values: flip(r.values) }));
    if (s.stack) s.stack = { ...s.stack, rows: s.stack.rows.map((r) => ({ ...r, values: flip(r.values) })) };
    if (s.panels) s.panels = s.panels.map((p) => ({ ...p, rows: p.rows.map((r) => ({ ...r, values: flip(r.values) })) }));
  }
  return s;
}
function figureControls(spec, prepared, figSvg = '') {
  const o = figOpts(spec), items = [];
  // Show values also comes back for any chart whose labels were hidden, so they can be restored.
  if (VALUE_KINDS.has(prepared.kind) || o.hideAll) items.push(['values', 'Show values', o.values && !o.hideAll]);
  // Hide title / subtitle: the figure closes up, so the chart starts higher (title-less figures for slides).
  items.push(['hideTitle', 'Hide title', !!o.hideTitle], ['hideSubtitle', 'Hide subtitle', !!o.hideSubtitle]);
  if (prepared.hasLegend || o.hideLegend) items.push(['hideLegend', 'Hide legend', !!o.hideLegend]);
  // Horizontal stacks (Closure commitments, ranking bars) can drop the total at the end of each bar.
  // Plain horizontal bars (status bars, rankings, country profile) can drop their value labels the same way.
  if (['stacked-h', 'hbar'].includes(prepared.kind) && (!spec.noTotals || o.hideTotals)) items.push(['hideTotals', prepared.kind === 'hbar' ? 'Hide values' : 'Hide totals', !!o.hideTotals]);
  // Paris Agreement marker on charts whose years include 2015.
  if (prepared.parisAvailable) items.push(['paris', 'Show Paris Agreement', !!prepared.paris]);
  // Hollow points (e.g. partial coverage): can be hidden, with the footnote naming those years.
  if (!spec.hatchedOption && Object.values(spec.hollow || {}).some((v) => v.length)) items.push(['hideHollow', 'Hide hollow points', !!o.hideHollow]);

  // Highlight latest follows the GEM Color Guide's "pop and background": the latest period stands out
  // (GEM orange for one series; full colour against faded earlier periods for several). Mark latest as
  // partial is the opposite - a lighter latest period, for an H1 figure shown beside full years.
  if (spec.timeSeries && (VALUE_KINDS.has(prepared.kind) || prepared.kind === 'mixed')) items.push(['highlight', 'Highlight latest', !!o.highlight && !o.partial], ['partial', 'Mark latest as partial', !!o.partial]);
  if (retirementTargets(spec)) items.push(['negative', 'Retirements as negative', o.negative]);
  const ax = axisPrefs.get(spec.editKey) || {};
  // Offer "Show …-axis" whenever an axis is missing, whether hidden by a click or by "Show values".
  const restore = AXIS_KINDS.has(prepared.kind) && prepared.rows?.length !== 0 ? ['y', 'x'].filter((a) => ax[a] === 'hide' || !figSvg.includes(`data-axis="${a}"`)).map((a) => `<button type="button" class="axis-restore" data-axis="${a}">Show ${a}-axis</button>`).join('') : '';
  const select = (key, label, choices, value) => `<label class="chart-check chart-select">${label} <select data-option-select="${key}">${choices.map(([v, t]) => `<option value="${v}"${v === value ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const stacked = prepared.kind === 'stacked-v' && !prepared.percent;
  const selects = o.values && !o.hideAll && VALUE_KINDS.has(prepared.kind) && prepared.kind !== 'country-change'
    ? select('which', 'Label', [['auto', 'Automatic'], ['all', 'All'], ['latest', 'Latest'], ['ends', 'First & last'], ['minmax', 'Min & max'], ['none', 'None']], o.which || 'auto')
      + (stacked ? select('stackLabels', 'Stacks', [['totals', 'Totals'], ['segments', 'Each segment'], ['shares', 'Each segment (%)']], o.stackLabels || 'totals') : '')
    : '';
  const remSel = spec.remainderPanels && !prepared.swappedOn ? select('remainder', esc(spec.remainderLabel), [['total', 'Total'], ['excl', esc(spec.remainderExclLabel || 'Excluding')], ...(spec.remainderBoth ? [['both', 'Both']] : [])], remainderChoice(spec, o)) : '';
  const ageSel = spec.ageBands ? select('ageGroup', 'Group older plants', [['', 'No'], ['41', '41+'], ['51', '51+']], o.ageGroup || '') : '';
  // Unit charts that flag units past an age (country profile): the age can be changed.
  const flagSel = spec.flagAgeChoices ? select('flagAge', 'Highlight units aged', spec.flagAgeChoices.map((a) => [String(a), `${a}+ years`]), String(o.flagAge || spec.flagAge)) : '';
  const html = items.map(([key, label, on]) => `<label class="chart-check"><input type="checkbox" data-option="${key}"${on ? ' checked' : ''}> ${label}</label>${key === 'values' ? selects : ''}`).join('');
  // Colours: a preset for the figure, then any single series (opens the colour popover).
  let colourHtml = '';
  if (colourable(prepared)) {
    const cc = colourChoices.get(colourPage(spec)) || {}, names = colourNames(prepared);
    colourHtml = `<div class="chart-colours"><label class="chart-check chart-select">Colours <select data-colour-preset>${COLOUR_PRESETS.map(([v, t]) => `<option value="${v}"${(cc.preset || 'gem') === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`
      + (cc.preset === 'highlight' ? `<label class="chart-check chart-select">Highlight <select data-colour-highlight>${names.map((n) => `<option value="${esc(n)}"${(cc.highlight || names[0]) === n ? ' selected' : ''}>${esc(prepared.seriesLabels?.[n] ?? n)}</option>`).join('')}</select></label>` : '')
      + `<div class="chart-colour-list">${names.map((n) => `<button type="button" data-colour-series="${esc(n)}" title="Change colour"><i style="background:${String(prepared.colors?.[n] ?? '#ccc').replace('hatch:', '')}"></i>${esc(prepared.seriesLabels?.[n] ?? n)}</button>`).join('')}</div>`
      + (cc.preset || Object.keys(cc.overrides || {}).length ? '<button type="button" class="chart-colour-reset">Reset colours</button>' : '') + '</div>';
  }
  const logoSel = `<label class="chart-check chart-select">Logo colour <select data-logo-colour>${LOGO_COLOURS.map(([c, t]) => `<option value="${c}"${c === logoColour ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const ownSel = (spec.optionSelects || []).filter((d) => !d.kinds || d.kinds.includes(prepared.kind)).map((d) => select(d.key, esc(d.label), d.choices, String(d.onChange ? d.value : o[d.key] ?? d.value))).join('');
  return { menu: ownSel + remSel + ageSel + flagSel + html + colourHtml + logoSel, restore };
}

// Automatic text and layout for a view, before any text the user typed.
// Statuses and changes stack in pipeline order (operating at the base), so the colour ramp reads as a pipeline.
const SCHEME_ORDER = {
  statuses: ['Operating', 'Operating + Mothballed', 'Mothballed', 'Construction', 'Active pipeline', 'Permitted', 'Pre-permit', 'Pre-construction', 'Announced', 'Shelved', 'Shelved + Cancelled', 'Cancelled', 'Retired'],
  tech: ['subcritical', 'supercritical', 'ultra-supercritical', 'IGCC', 'unknown'],
  changes: ['Started operating', 'Resumed operating', 'Construction (started or resumed)', 'Started construction', 'Resumed construction', 'Proposal advanced', 'Permitted', 'Re-proposed', 'Proposed (new or revived)', 'Newly proposed', 'Suspended construction', 'Mothballed', 'Shelved + Cancelled', 'Shelved', 'Proposal moved back', 'Cancelled', 'Retired'],
};
// Pipeline rank of a status or change name (pickers list chosen items in the order charts use).
export function schemeRank(scheme, name) { const order = SCHEME_ORDER[scheme] || [], i = order.indexOf(name); return i < 0 ? order.length : i; }
function orderByScheme(spec) {
  const order = SCHEME_ORDER[spec.colorScheme];
  // Once someone drags the picker's chips, the chart keeps their order.
  if (!order || !spec.series?.length || spec.keepSeriesOrder) return spec;
  // A split status ("Active pipeline excluding Announced") ranks with the status it came from.
  const rank = (x) => { const i = order.indexOf(spec.seriesBase?.[x] ?? x); return i < 0 ? order.length : i; };
  const out = { ...spec, series: [...spec.series].sort((a, b) => rank(a) - rank(b)) };
  // Stacked and Shares views draw from the precomputed stack, so reorder its series and base names
  // together (row values are keyed by name). A remainder ranks by the status it was derived from.
  if (spec.stack?.series?.length) {
    const st = spec.stack, idx = st.series.map((_, j) => j).sort((a, b) => rank(st.base[a]) - rank(st.base[b]));
    out.stack = { ...st, series: idx.map((j) => st.series[j]), base: idx.map((j) => st.base[j]) };
  }
  return out;
}
function autoSpec(spec) { return applyDisplayMode(applyRowOptions(applyRanking(applyFigureOptions(orderByScheme(spec))))); }
// Edited titles always win over the automatic ones.
function resolveSpec(spec) { return withOverrides(autoSpec(spec)); }

function displayControls(spec) {
  if (!spec.displayModes) return '';
  const mode = displayMode(spec), several = spec.series.length > 1, isBar = mode !== 'line' && mode !== 'area', layout = gridState(spec), grid = layout.grid && several;
  const btn = (value, label, active, disabled = false, title = '') => `<button type="button" data-mode="${value}" class="${active ? 'active' : ''}"${disabled ? ' disabled' : ''}${title ? ` title="${esc(title)}"` : ''}>${label}</button>`;
  const opt = (attr, value, label, active) => `<button type="button" ${attr}="${value}" class="${active ? 'active' : ''}">${label}</button>`;
  let html = '<div class="chart-display">';
  if (spec.forceGrid) {
    const layout = gridState(spec), swap = !!(spec.swapped && layout.swap);
    if (spec.swapped) {
      html += `<span class="chart-display-label">Panels</span><div class="chart-seg">${opt('data-swap', '', 'By region', !swap)}${opt('data-swap', '1', esc(spec.swapLabel || 'By category'), swap)}</div>`;
      if (swap) { const c = swapChart(spec, layout); html += `<span class="chart-display-label">Chart</span><div class="chart-seg">${opt('data-swap-chart', 'line', 'Line', c === 'line')}${opt('data-swap-chart', 'bar', 'Bar', c === 'bar')}</div>`; }
    }
    return `${html}<span class="chart-display-label">Scale</span><div class="chart-seg">${opt('data-scale', 'same', 'Same', layout.scale !== 'independent')}${opt('data-scale', 'independent', 'Independent', layout.scale === 'independent')}</div></div>${spec.stackBlocked && !swap ? `<p class="chart-display-note">${esc(spec.stackBlocked)}</p>` : ''}`;
  }
  if (several) html += `<span class="chart-display-label">Layout</span><div class="chart-seg">${opt('data-layout', 'single', 'Single', !grid)}${opt('data-layout', 'grid', 'Grid', grid)}</div>`;
  html += `<span class="chart-display-label">Chart</span><div class="chart-seg">${btn('line', 'Line', mode === 'line')}${spec.allowArea ? btn('area', 'Area', mode === 'area') : ''}${btn('bar', 'Bar', isBar)}</div>`;
  if (grid) {
    html += `<span class="chart-display-label">Scale</span><div class="chart-seg">${opt('data-scale', 'same', 'Same', layout.scale !== 'independent')}${opt('data-scale', 'independent', 'Independent', layout.scale === 'independent')}</div></div>`;
    return html;
  }
  if (isBar && several) {
    const blocked = spec.stackBlocked;
    html += `<span class="chart-display-label">${esc(spec.seriesNoun || 'Regions')}</span><div class="chart-seg">${btn('separate', 'Separate', mode === 'separate')}${btn('stacked', 'Stacked', mode === 'stacked', !!blocked, blocked)}${btn('shares', 'Shares', mode === 'shares', !!blocked, blocked)}${btn('combined', 'Combined', mode === 'combined', !!blocked, blocked)}</div>`;
  }
  html += '</div>';
  if (isBar && several && spec.stackBlocked) html += `<p class="chart-display-note">${esc(spec.stackBlocked)}</p>`;
  return html;
}
const observed = new WeakMap();

// Legend edits, kept per view like title edits and applied to the figure only (never the table):
// renamed categories, and categories hidden on charts without their own legend toggles.
const legendLabels = new Map(); // editKey -> { series name: label }
const legendHidden = new Map(); // editKey -> Set of hidden series
const HIDEABLE_KINDS = new Set(['lines', 'grouped', 'stacked-v', 'stacked-h', 'grid', 'swarm']);
const capitalize = (name) => String(name).charAt(0).toUpperCase() + String(name).slice(1);

// ---------- colours chosen by the user ----------
// Per page (the view part of editKey), remembered in this browser: a preset for the whole figure and
// colours for single series. Hatched series stay hatched in their new colour.
// Every colour offered is from GEM's guides: the style guide's categorical palettes (core and
// extended), then the GEM Color Guide's secondary colours, fossil red ramp, neutral purples and greys.
const GEM_PALETTE = [
  '#016B83', '#FE4F2D', '#4A57A8', '#7F142A', '#65BD8B', '#099ED8', '#CA4A50', '#004F61', '#061F5F', // categorical
  '#004A63', '#002430', '#FFE366', '#95E6AF', '#A0AAE5', '#5d0e1e', '#a93841', '#df8182', '#f6c9c6', // brand + secondary, fossil ramp
  '#412e7a', '#6c51bd', '#9d88dd', '#4c6267', '#6e8c91', '#BECCCF', // neutral purples, greys
];
// "One colour": the GEM Color Guide's four-step blue ramp (renewables4), stretched when there are more series.
const MONO_RAMP = ['#015F74', '#058BB8', '#1EAEE6', '#8CD3EF'];
const COLOUR_PRESETS = [['gem', 'GEM'], ['mono', 'One colour'], ['highlight', 'Highlight one'], ['cb', 'Categorical (colour-blind friendly)']];
function rampAt(ramp, t) { // t in 0..1 along the ramp's stops
  const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)), x = Math.max(0, Math.min(1, t)) * (ramp.length - 1), i = Math.min(Math.floor(x), ramp.length - 2), f = x - i;
  const a = hex(ramp[i]), b = hex(ramp[i + 1]);
  return `#${a.map((v, k) => Math.round(v + (b[k] - v) * f).toString(16).padStart(2, '0')).join('')}`;
}
const colourChoices = new Map(); // page -> { preset, highlight, overrides: { series: hex } }
try { Object.entries(JSON.parse(localStorage.getItem('gem-chart-colours') || '{}')).forEach(([k, v]) => colourChoices.set(k, v)); } catch (e) { /* storage unavailable */ }
const saveColours = () => { try { localStorage.setItem('gem-chart-colours', JSON.stringify(Object.fromEntries(colourChoices))); } catch (e) { /* storage unavailable */ } };
const colourPage = (spec) => String(spec.editKey ?? 'chart').split(':')[0];
const colourable = (s) => !s.measureOf && (s.series?.length || s.legend?.length);
const colourNames = (s) => [...new Set([...(s.series || []), ...(s.legend || []).map((x) => x.name)])];
function setColourChoice(spec, change) {
  const page = colourPage(spec), cur = colourChoices.get(page) || {};
  const next = { ...cur, ...change, overrides: { ...(cur.overrides || {}), ...(change.overrides || {}) } };
  Object.keys(next.overrides).forEach((k) => { if (next.overrides[k] == null) delete next.overrides[k]; });
  if ((!next.preset || next.preset === 'gem') && !Object.keys(next.overrides).length) colourChoices.delete(page); else colourChoices.set(page, next);
  saveColours();
}
function applyColourChoices(s) {
  const cc = colourChoices.get(colourPage(s));
  if (!cc || !colourable(s)) return;
  const names = colourNames(s), colors = { ...s.colors };
  (s.legend || []).forEach((it) => { if (colors[it.name] == null && it.color) colors[it.name] = it.color; });
  const keep = (orig, hex) => (String(orig ?? '').startsWith('hatch:') ? `hatch:${hex}` : hex);
  if (cc.preset === 'mono') names.forEach((nm, i) => { colors[nm] = keep(colors[nm], names.length <= MONO_RAMP.length ? MONO_RAMP[i] : rampAt(MONO_RAMP, i / (names.length - 1))); });
  if (cc.preset === 'highlight') { const hi = names.includes(cc.highlight) ? cc.highlight : names[0]; names.forEach((nm) => { if (nm !== hi) colors[nm] = keep(colors[nm], '#BECCCF'); }); }
  // GEM's categorical palette is chosen to be colour-blind friendly (style guide), in its own order.
  if (cc.preset === 'cb') names.forEach((nm, i) => { colors[nm] = keep(colors[nm], PALETTE[i % PALETTE.length]); });
  Object.entries(cc.overrides || {}).forEach(([nm, hex]) => { if (names.includes(nm)) colors[nm] = keep(colors[nm], hex); });
  s.colors = colors;
  s.legend = s.legend?.map((it) => ({ ...it, color: colors[it.name] ?? it.color }));
  const markerColors = new Map((s.legend || []).filter((it) => it.marker).map((it) => [it.marker, it.color]));
  if (markerColors.size) s.markers = (s.markers || []).map((m) => ({ ...m, color: markerColors.get(m.label) ?? m.color }));
}
// The popover for one series: palette swatches, any hex colour, reset, and (where the legend can
// hide series) Hide / Show - the swatch used to do that on its own.
function openColourEditor(panel, spec, prepared, name, event) {
  panel.querySelector('.value-format')?.remove();
  const cur = String(prepared.colors?.[name] ?? (prepared.legend || []).find((x) => x.name === name)?.color ?? '#016B83').replace('hatch:', '');
  const item = (prepared.legend || []).find((x) => x.name === name), canHide = prepared.hideable && item;
  const box = document.createElement('div');
  box.className = 'value-format colour-editor';
  box.innerHTML = `<strong>${esc(item?.label ?? name)}</strong>
    <div class="colour-swatches">${GEM_PALETTE.map((h) => `<button type="button" data-hex="${h}" title="${h}" style="background:${h}"${h.toLowerCase() === cur.toLowerCase() ? ' class="on"' : ''}></button>`).join('')}</div>
    <label>Hex <input type="text" data-f="hex" value="${esc(cur)}" spellcheck="false"></label>
    <div class="value-format-actions">${canHide ? `<button type="button" data-act="hide">${item.inactive ? 'Show' : 'Hide'} this category</button>` : ''}<button type="button" data-act="reset">Reset</button><button type="button" data-act="done">Apply</button></div>`;
  const host = panel.getBoundingClientRect();
  panel.append(box);
  const left = Math.min(event.clientX - host.left + panel.scrollLeft, panel.clientWidth - box.offsetWidth - 8);
  Object.assign(box.style, { left: `${Math.max(8, left)}px`, top: `${event.clientY - host.top + panel.scrollTop + 12}px` });
  const close = () => { box.remove(); document.removeEventListener('pointerdown', outside, true); };
  const outside = (e) => { if (!box.contains(e.target)) close(); };
  const set = (hex) => { setColourChoice(spec, { overrides: { [name]: hex } }); close(); renderChart(panel, spec); };
  box.querySelectorAll('[data-hex]').forEach((b) => b.addEventListener('click', () => set(b.dataset.hex)));
  const fromInput = () => { let v = box.querySelector('[data-f="hex"]').value.trim(); if (/^[0-9a-f]{6}$/i.test(v)) v = `#${v}`; if (/^#[0-9a-f]{6}$/i.test(v)) set(v.toUpperCase()); };
  box.querySelector('[data-act="done"]').addEventListener('click', fromInput);
  box.querySelector('[data-act="reset"]').addEventListener('click', () => set(null));
  box.querySelector('[data-act="hide"]')?.addEventListener('click', () => {
    if (prepared.measureToggle) { // Added / Retired / Net change
      const hidden = new Set(measureHidden.get(spec.editKey) || []);
      if (hidden.has(name)) hidden.delete(name); else if (['Added', 'Retired', 'Net change'].filter((x) => !hidden.has(x)).length > 1) hidden.add(name);
      measureHidden.set(spec.editKey, hidden); close(); renderChart(panel, spec); return;
    }
    const store = prepared.toggle ? hiddenSeries : legendHidden, key = prepared.toggle ? spec.toggleKey : spec.editKey;
    const hidden = store.get(key) || new Set();
    if (hidden.has(name)) hidden.delete(name); else if (prepared.series.filter((x) => !hidden.has(x)).length > 1) hidden.add(name);
    store.set(key, hidden); close(); renderChart(panel, spec);
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); fromInput(); } if (e.key === 'Escape') close(); });
  setTimeout(() => document.addEventListener('pointerdown', outside, true));
}

function prepare(spec) {
  const s = { ...spec };
  const labels = (s.editKey != null && legendLabels.get(s.editKey)) || {};
  const named = (name, fallback = name) => labels[name] ?? fallback;
  s.seriesLabels = labels;
  s.xLabels = (s.editKey != null && xLabelOverrides.get(s.editKey)) || null;
  if (s.series?.length) {
    s.colors = { ...seriesColors(s.series, s.colorScheme), ...(s.colors || {}) };
    // Region panels: each region keeps its colour, full for added, a light tint for retired and a
    // dark shade for the net change line.
    if (s.measureOf) {
      const regionColors = seriesColors([...new Set(s.series.map((x) => s.measureOf[x].geo))]);
      s.colors = Object.fromEntries(s.series.map((x) => { const { geo, measure } = s.measureOf[x], c = regionColors[geo]; return [x, measure === 'Retired' ? lighten(c, 0.5) : measure === 'Net change' ? darken(c) : c]; }));
    }
    if (s.kind === 'lines' || (s.kind === 'grid' && s.gridChart === 'line')) s.colors = { ...s.colors, ...(LINE_COLORS[s.colorScheme] || {}) };
    // Reference lines are independent legend items, so keep the legend interactive even when the
    // underlying chart has only one series.
    // A reference line with no values for the places shown (no phaseout pledges there) is left out,
    // with its footer note, rather than listed in the legend with nothing drawn.
    if (s.refLine && !(s.panels ? s.panels.flatMap((p) => p.rows) : s.rows || []).some((r) => r.ref != null)) {
      if (s.refLine.note && typeof s.source === 'string') s.source = s.source.replace(` ${s.refLine.note}`, '').replace(s.refLine.note, '');
      s.refLine = undefined;
    }
    const hideable = s.toggle || !!s.refLine || (s.series.length > 1 && HIDEABLE_KINDS.has(s.kind));
    if (hideable) {
      const store = s.toggle ? hiddenSeries : legendHidden, key = s.toggle ? s.toggleKey : s.editKey;
      const hidden = store.get(key) || new Set();
      if (s.series.every((x) => hidden.has(x))) hidden.clear();
      s.activeSeries = s.series.filter((x) => !hidden.has(x));
      s.hideable = true;
      s.legend = s.series.map((name) => {
        const base = s.toggle ? capitalize(name) : name;
        return { name, defaultLabel: base, label: named(name, base), color: s.colors[name], inactive: hidden.has(name) };
      });
      // A reference line (Without phaseouts) can be hidden like a series: it joins the legend as a dashed line.
      if (s.refLine) { s.refOff = hidden.has(s.refLine.label); if (s.refOff && s.refLine.note && typeof s.source === 'string') s.source = s.source.replace(` ${s.refLine.note}`, '').replace(s.refLine.note, ''); s.legend.push({ name: s.refLine.label, defaultLabel: s.refLine.label, label: named(s.refLine.label), color: s.refLine.color, shape: 'dash', ref: true, inactive: s.refOff }); }
      // Lines name themselves at their ends (up to six); the legend is then only an on-screen control.
      if (s.kind === 'lines') s.legendScreenOnly = !s.keepLegend && s.activeSeries.length > 1 && s.activeSeries.length <= 6;
      if (s.kind === 'grid' && !s.measureOf) s.legendScreenOnly = true; // each panel is titled with its series
    } else if (s.legendFromSeries) s.legend = s.series.map((name) => ({ name, defaultLabel: name, label: named(name), color: s.colors[name] }));
  } else s.colors = { ...(s.colors || {}) };
  // "{series}" in an automatic subtitle lists the series actually shown, under their current names.
  if (typeof s.subtitle === 'string' && s.subtitle.includes('{series}')) {
    const shown = (s.activeSeries || s.series || []).map((x) => named(x));
    s.subtitle = s.subtitle.replace('{series}', shown.length <= 4 ? shown.join(', ') : `${shown.length} regions`);
  }
  // Figures explained in their note carry no legend.
  if (s.noLegend) { s.legend = undefined; if (!s.panels && !s.measureOf) { s.hideable = false; if (s.series?.length) s.activeSeries = s.series; } }
  // Options → Hide legend: the legend (or a grid's key) is left out; series hidden from it stay hidden.
  s.hasLegend = !!(s.legend?.length || (s.panels && s.series?.length > 1) || (s.measureOf && s.gridChart !== 'line'));
  if (s.hideLegend) s.legend = undefined;
  s.parisAvailable = !!s.parisOption && ['lines', 'bar', 'mixed', 'stacked-v', 'grouped', 'grid'].includes(s.kind)
    && (s.panels?.[0]?.rows || s.rows || []).some((r) => ['2015', 'H2 2015'].includes(String(r.label)));
  if (s.legend && !s.hideable) s.legend = s.legend.map((item) => ({ ...item, defaultLabel: item.defaultLabel ?? item.label ?? item.name, label: named(item.name, item.label ?? item.name) }));
  // Added / Retired / Net change can be hidden: from the legend of the single-region chart, or from
  // the key of the region grid (every panel at once).
  if (s.kind === 'mixed' || s.measureOf) {
    const hidden = measureHidden.get(s.editKey) || new Set();
    s.measureToggle = true;
    s.hiddenMeasures = hidden;
    if (s.kind === 'mixed') { s.hideable = !!s.legend?.length; s.legend = s.legend?.map((item) => ({ ...item, inactive: hidden.has(item.name) })); }
    else s.activeSeries = s.series.filter((x) => !hidden.has(s.measureOf[x].measure));
  }
  applyColourChoices(s);
  return s;
}

function panelSpace(panel) {
  const style = getComputedStyle(panel);
  return panel.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
}
function chartWidth(panel) {
  return Math.round(Math.max(600, Math.min(1200, panelSpace(panel) || 1000)));
}

export function renderChart(panel, spec) {
  panel.hidden = false;
  renderedPanels.add(panel);
  if (panel._chart && panel._chart.spec.editKey !== spec.editKey) { textOverrides.clear(); legendLabels.clear(); }
  const edited = textOverrides.has(spec.editKey) || Object.keys(legendLabels.get(spec.editKey) || {}).length > 0 || Object.keys(xLabelOverrides.get(spec.editKey) || {}).length > 0;
  const prepared = prepare({ ...resolveSpec(spec), editable: spec.editKey != null });
  // GEM style guide: figures are at most 800px wide (header and footer included).
  // Grids (several panels) and tables keep their wider layouts so panels sit side by side.
  const wide = ['rank-table', 'grid', 'rank-grid'].includes(prepared.kind);
  let width = Math.min(chartWidth(panel), wide ? (prepared.maxWidth || Infinity) : Math.min(800, prepared.maxWidth || 800));
  // Small panels (country profile): the figure is laid out as on a full page and shrunk to fit, so
  // text, lines and margins scale together - but never below spec.minScale (text stays readable).
  if (spec.minScale && !wide) { const space = panelSpace(panel) || width; width = Math.round(Math.min(800, Math.max(space, space / spec.minScale))); }
  const fig = buildFigure(prepared, width);
  // One line of help: what can be clicked in this particular figure.
  const swarm = prepared.kind === 'swarm';
  const clickable = ['the title, subtitle or source', !swarm && prepared.legend?.length && 'the legend', AXIS_KINDS.has(prepared.kind) && 'an axis or its labels', /data-v="1"/.test(fig.svg) && 'a value label', /data-heading="1"/.test(fig.svg) && 'a panel heading'].filter(Boolean);
  const hint = `${spec.hint || 'Hover for values'} · Click ${clickable.length > 1 ? `${clickable.slice(0, -1).join(', ')} or ${clickable.at(-1)}` : clickable[0]} to edit it${prepared.panels || (prepared.measureOf && prepared.kind === 'grid') ? ' · Click a key item to hide or show it' : ''}${swarm && prepared.legend?.length > 1 ? ' · Click a legend item to show or hide those units' : ''}${!swarm && colourable(prepared) && (prepared.legend?.length || (prepared.panels && !prepared.measureOf)) ? ' · Click a colour square to change it' : ''}`;
  // One quiet row: how the chart is drawn on the left; options, reset and download on the right.
  const fc = figureControls(spec, prepared, fig.svg);
  const menu = (cls, label, body, open) => `<details class="chart-menu ${cls}"${open ? ' open' : ''}><summary>${label}</summary><div class="chart-menu-panel">${body}</div></details>`;
  const options = fc.menu ? menu('chart-options-menu', 'Options', `<div class="chart-options">${fc.menu}</div>`, panel._optionsOpen) : '';
  const download = menu('chart-download', figureLinkHandler ? 'Download & share' : 'Download', '<button type="button" class="chart-export" data-format="png">PNG image</button><button type="button" class="chart-export" data-format="svg">SVG (vector)</button>'
    + (figureLinkHandler ? '<button type="button" class="chart-export chart-share" data-share>Copy link to this figure</button>' : ''), false);
  panel.innerHTML = `<div class="chart-toolbar">${displayControls(spec)}${rowOptionControls(spec)}${rankControls(spec)}<div class="chart-toolbar-end">${fc.restore}${edited ? '<button type="button" class="chart-reset">Reset text</button>' : ''}${options}${download}</div></div><p class="chart-hint">${esc(hint)}</p><div class="chart-figure">${fig.svg}</div><div class="gem-tooltip" hidden></div>`;
  // Tell the page which colours this drawing used (summary-card swatches follow them, including the
  // deeper shades line charts use for pale categories). Stack remainders and region panels also
  // report under the region's own name.
  const drawn = { ...(prepared.baseColors || {}), ...(prepared.colors || {}) };
  if (prepared.measureOf) Object.entries(prepared.measureOf).forEach(([x, { geo, measure }]) => { if (measure === 'Added') drawn[geo] = drawn[x]; });
  panel.dispatchEvent(new CustomEvent('gem:colors', { detail: drawn }));
  // Options stay open while choices are made (each change redraws the chart); menus close on Escape or a click elsewhere.
  panel.querySelector('.chart-options-menu')?.addEventListener('toggle', (e) => { panel._optionsOpen = e.target.open; });
  if (!panel._menusWired) {
    panel._menusWired = true;
    const closeAll = () => { panel.querySelectorAll('.chart-menu[open]').forEach((d) => { d.open = false; }); panel._optionsOpen = false; };
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('.chart-menu') || !panel.contains(e.target)) closeAll(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
  }
  panel._chart = { spec, width, avail: chartWidth(panel) };
  const svg = panel.querySelector('svg'), layer = svg.querySelector('.hover-layer'), tooltip = panel.querySelector('.gem-tooltip');
  svg.style.maxWidth = `${width}px`;
  svg.querySelectorAll('.edit-target').forEach((target) => target.addEventListener('click', () => openTextEditor(panel, spec, target, prepared)));
  panel.querySelector('.chart-reset')?.addEventListener('click', () => { textOverrides.delete(spec.editKey); legendLabels.delete(spec.editKey); xLabelOverrides.delete(spec.editKey); renderChart(panel, spec); });
  svg.querySelectorAll('.legend-rename').forEach((target) => target.addEventListener('click', () => openTextEditor(panel, spec, target, prepared)));
  svg.querySelectorAll('.xlabel-edit').forEach((target) => target.addEventListener('click', () => openTextEditor(panel, spec, target, prepared)));
  svg.querySelectorAll('.legend-swatch').forEach((target) => target.addEventListener('click', (event) => openColourEditor(panel, spec, prepared, target.dataset.series, event)));
  svg.querySelectorAll('.legend-toggle').forEach((target) => target.addEventListener('click', () => {
    if (prepared.measureToggle) {
      const hidden = new Set(measureHidden.get(spec.editKey) || []), m = target.dataset.series;
      if (hidden.has(m)) hidden.delete(m);
      else if (['Added', 'Retired', 'Net change'].filter((x) => !hidden.has(x)).length > 1) hidden.add(m); // keep at least one
      measureHidden.set(spec.editKey, hidden);
      renderChart(panel, spec);
      return;
    }
    const name = target.dataset.series, store = prepared.toggle ? hiddenSeries : legendHidden, key = prepared.toggle ? spec.toggleKey : spec.editKey;
    const hidden = store.get(key) || new Set();
    if (hidden.has(name)) hidden.delete(name);
    else if (prepared.refLine?.label === name) hidden.add(name); // a reference line can be hidden independently
    else if (prepared.series.filter((x) => !hidden.has(x)).length > 1) hidden.add(name); // keep at least one
    store.set(key, hidden);
    renderChart(panel, spec);
  }));
  panel.querySelectorAll('.chart-display button[data-top]').forEach((button) => button.addEventListener('click', () => {
    rankTopN.set(spec.editKey, Number(button.dataset.top));
    renderChart(panel, spec);
  }));
  panel.querySelectorAll('.chart-display button[data-ranknamed]').forEach((button) => button.addEventListener('click', () => {
    rankNamed.set(spec.editKey, Number(button.dataset.ranknamed));
    renderChart(panel, spec);
  }));
  panel.querySelectorAll('.chart-display button[data-ranklayout]').forEach((button) => button.addEventListener('click', () => {
    rankLayout.set(spec.editKey, button.dataset.ranklayout);
    renderChart(panel, spec);
  }));
  panel.querySelectorAll('.chart-display button[data-rankshow]').forEach((button) => button.addEventListener('click', () => {
    rankShow.set(spec.editKey, button.dataset.rankshow);
    if (button.dataset.rankshow === 'bars' && rankPeriod.get(spec.editKey) === 'both') rankPeriod.delete(spec.editKey);
    // The controls swap the status select for the picker; when that changes the data they re-query
    // and redraw (and cancel this event), otherwise redraw here.
    const ev = new CustomEvent('gem:rankshow', { detail: button.dataset.rankshow, bubbles: true, cancelable: true });
    if (panel.dispatchEvent(ev)) renderChart(panel, spec);
  }));
  panel.querySelectorAll('.chart-display button[data-period]').forEach((button) => button.addEventListener('click', () => {
    rankPeriod.set(spec.editKey, button.dataset.period === 'both' ? 'both' : Number(button.dataset.period));
    renderChart(panel, spec);
  }));
  // Clickable labels and axis zones sit above the hover layer so clicks reach them.
  const top = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  // x-axis label targets go last, above the axis's hide-on-click zone.
  [...svg.querySelectorAll('[data-v], .axis-toggle'), ...svg.querySelectorAll('.xlabel-edit')].forEach((el) => {
    const g = el.closest('g[transform]'), t = g && g !== svg ? g.getAttribute('transform') : null;
    if (t) { const w = document.createElementNS('http://www.w3.org/2000/svg', 'g'); w.setAttribute('transform', t); w.append(el); top.append(w); } else top.append(el);
  });
  svg.append(top);
  // Axes: click to hide; "Show x-axis" / "Show y-axis" brings them back.
  const setAxis = (axis, value) => { axisPrefs.set(spec.editKey, { ...(axisPrefs.get(spec.editKey) || {}), [axis]: value }); renderChart(panel, spec); };
  svg.querySelectorAll('.axis-toggle').forEach((t) => t.addEventListener('click', () => setAxis(t.dataset.axis, 'hide')));
  panel.querySelectorAll('.axis-restore').forEach((b) => b.addEventListener('click', () => setAxis(b.dataset.axis, b.dataset.axis === 'y' ? 'show' : undefined)));
  svg.querySelectorAll('[data-v]').forEach((t) => t.addEventListener('click', (event) => openFormatEditor(panel, spec, event)));
  panel.querySelector('.chart-options select[data-colour-preset]')?.addEventListener('change', (e) => { setColourChoice(spec, { preset: e.target.value }); renderChart(panel, spec); });
  panel.querySelector('.chart-options select[data-colour-highlight]')?.addEventListener('change', (e) => { setColourChoice(spec, { highlight: e.target.value }); renderChart(panel, spec); });
  panel.querySelectorAll('.chart-options button[data-colour-series]').forEach((b) => b.addEventListener('click', (event) => openColourEditor(panel, spec, prepared, b.dataset.colourSeries, event)));
  panel.querySelector('.chart-options .chart-colour-reset')?.addEventListener('click', () => { colourChoices.delete(colourPage(spec)); saveColours(); renderChart(panel, spec); });
  panel.querySelector('.chart-options select[data-logo-colour]')?.addEventListener('change', (e) => {
    logoColour = e.target.value;
    try { localStorage.setItem('gem-logo-colour', logoColour); } catch (err) { /* storage unavailable */ }
    [...renderedPanels].forEach((p) => { if (!p.isConnected || !p._chart) renderedPanels.delete(p); else renderChart(p, p._chart.spec); });
  });
  panel.querySelectorAll('.chart-options select[data-option-select]').forEach((sel) => sel.addEventListener('change', () => {
    // An option the page owns (e.g. Rest of world, which needs new data) goes to the page.
    const own = (spec.optionSelects || []).find((d) => d.key === sel.dataset.optionSelect && d.onChange);
    if (own) { own.onChange(sel.value); return; }
    const cur = figOpts(spec);
    figureOptions.set(spec.editKey, sel.dataset.optionSelect === 'which' && sel.value === 'none' ? { ...cur, values: false, hideAll: true, which: 'auto' } : { ...cur, [sel.dataset.optionSelect]: sel.value });
    renderChart(panel, spec);
  }));
  panel.querySelectorAll('.chart-options input[data-option]').forEach((input) => input.addEventListener('change', () => {
    const next = { ...figOpts(spec), [input.dataset.option]: input.checked };
    // Show values off means no value labels at all, not just the optional ones.
    if (input.dataset.option === 'values') next.hideAll = !input.checked;
    figureOptions.set(spec.editKey, next);
    renderChart(panel, spec);
  }));
  panel.querySelector('.chart-display input[data-exclude]')?.addEventListener('change', (event) => {
    hiddenPlaces.set(spec.editKey, event.target.checked);
    renderChart(panel, spec);
  });
  panel.querySelectorAll('.chart-display button[data-swap], .chart-display button[data-swap-chart]').forEach((button) => button.addEventListener('click', () => {
    const layout = { ...gridState(spec) };
    if ('swap' in button.dataset) layout.swap = !!button.dataset.swap;
    if (button.dataset.swapChart) layout.swapChart = button.dataset.swapChart;
    gridLayouts.set(spec.editKey, layout);
    renderChart(panel, spec);
  }));
  panel.querySelectorAll('.chart-display button[data-layout], .chart-display button[data-scale]').forEach((button) => button.addEventListener('click', () => {
    const layout = { ...gridState(spec) };
    if (button.dataset.layout) layout.grid = button.dataset.layout === 'grid';
    if (button.dataset.scale) layout.scale = button.dataset.scale;
    gridLayouts.set(spec.editKey, layout);
    renderChart(panel, spec);
  }));
  panel.querySelectorAll('.chart-display button[data-mode]').forEach((button) => button.addEventListener('click', () => {
    let mode = button.dataset.mode;
    if (mode === 'bar') mode = displayModes.get(`${spec.editKey}:lastBar`) || 'separate';
    else if (mode !== 'line' && mode !== 'area') displayModes.set(`${spec.editKey}:lastBar`, mode);
    displayModes.set(spec.editKey, mode);
    renderChart(panel, spec);
  }));
  svg.querySelectorAll('.hit').forEach((hit) => {
    const i = Number(hit.dataset.i);
    hit.addEventListener('pointerenter', () => {
      let g = '';
      if (fig.hover.guide) {
        const gd = fig.hover.guide(i);
        g += `<line x1="${gd.x}" x2="${gd.x}" y1="${gd.y1}" y2="${gd.y2}" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3"/>`;
        g += fig.hover.dots(i).map((d) => `<circle cx="${d.x}" cy="${r1(d.y)}" r="5" fill="${d.color}" stroke="#fff" stroke-width="2"/>`).join('');
      } else if (fig.hover.ring) {
        const c = fig.hover.ring(i);
        g += `<circle cx="${c.x}" cy="${c.y}" r="${c.r}" fill="none" stroke="${INK}" stroke-width="2"/>`;
      } else if (fig.hover.band) {
        const b = fig.hover.band(i);
        g += `<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${r1(b.w)}" height="${r1(b.h)}" fill="#002430" fill-opacity=".07"/>`;
      }
      layer.innerHTML = g;
      let tooltipSpec = fig.hover.seriesNames ? { ...prepared, activeSeries: fig.hover.seriesNames(i) } : fig.hover.seriesName ? { ...prepared, activeSeries: [fig.hover.seriesName(i)] } : prepared;
      if (fig.hover.panelRows?.(i)) tooltipSpec = { ...tooltipSpec, rows: fig.hover.panelRows(i) };
      const tipFn = prepared.tooltip || spec.tooltip; // views like Concentration bring their own
      let html = tipFn ? tipFn(fig.hover.rowIndex ? fig.hover.rowIndex(i) : i, tooltipSpec) : '';
      for (const [key, label] of Object.entries(prepared.seriesLabels || {})) html = html.replaceAll(`<span>${key}</span>`, `<span>${esc(label)}</span>`);
      tooltip.innerHTML = html;
      tooltip.hidden = !tooltip.innerHTML;
    });
    hit.addEventListener('pointermove', (event) => {
      const box = panel.getBoundingClientRect();
      const px = event.clientX - box.left + panel.scrollLeft, py = event.clientY - box.top + panel.scrollTop;
      const tw = tooltip.offsetWidth, th = tooltip.offsetHeight;
      const left = px + 16 + tw > panel.clientWidth ? px - 16 - tw : px + 16;
      tooltip.style.left = `${Math.max(4, left)}px`;
      tooltip.style.top = `${Math.max(4, py - th - 12)}px`;
    });
    hit.addEventListener('pointerleave', () => { layer.innerHTML = ''; tooltip.hidden = true; });
  });
  panel.querySelector('.chart-share')?.addEventListener('click', (event) => { event.currentTarget.closest('details')?.removeAttribute('open'); figureLinkHandler?.(panel, spec); });
  panel.querySelectorAll('.chart-export[data-format]').forEach((button) => button.addEventListener('click', async () => {
    button.disabled = true;
    try { await exportChart(resolveSpec(spec), width, button.dataset.format); } finally { button.disabled = false; button.closest('details')?.removeAttribute('open'); }
  }));
  if (!observed.has(panel)) {
    let timer;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (panel._chart && !panel.hidden && Math.abs(chartWidth(panel) - panel._chart.avail) > 24) renderChart(panel, panel._chart.spec);
      }, 150);
    });
    ro.observe(panel);
    observed.set(panel, ro);
  }
}

// ---------- title / subtitle editing ----------

function openTextEditor(panel, spec, target, prepared) {
  if (panel.querySelector('.chart-text-editor')) return;
  const field = target.dataset.field, seriesName = target.dataset.series;
  const legendItem = field === 'legend' ? (prepared.legend || []).find((item) => item.name === seriesName) : null;
  const xLabel = field === 'xlabel' ? target.dataset.label : null;
  const svg = panel.querySelector('svg');
  const box = target.getBoundingClientRect(), host = panel.getBoundingClientRect();
  const scale = svg.getBoundingClientRect().width / Number(svg.getAttribute('width'));
  // The source line is often long, so it gets a wrapping box; Enter still saves.
  const input = document.createElement(field === 'source' ? 'textarea' : 'input');
  if (field === 'source') input.rows = 2; else input.type = 'text';
  input.className = `chart-text-editor ${field}`;
  const xDefault = target.dataset?.default ?? xLabel; // a heading's own text (its key carries a prefix)
  input.value = legendItem ? legendItem.label : xLabel != null ? (prepared.xLabels?.[xLabel] ?? xDefault) : prepared[field] || '';
  const sizes = { title: [28, 40], subtitle: [18, 30], source: [14, 24], legend: [16, 26], xlabel: [16, 26] }, [fontPx, minH] = sizes[field] || sizes.subtitle;
  const heading = !!target.dataset.heading;
  input.placeholder = { title: 'Chart title', subtitle: 'Subtitle (leave empty to remove)', source: 'Source line (leave empty for the standard one)', legend: 'Category name (leave empty to restore)', xlabel: heading ? 'Panel heading (leave empty to restore)' : 'Axis label (leave empty to restore)' }[field];
  input.setAttribute('aria-label', { title: 'Chart title', subtitle: 'Chart subtitle', source: 'Chart source line', legend: 'Legend category name', xlabel: heading ? 'Panel heading' : 'X-axis label' }[field]);
  Object.assign(input.style, {
    left: `${box.left - host.left + panel.scrollLeft}px`,
    top: `${box.top - host.top + panel.scrollTop}px`,
    width: `${field === 'legend' ? Math.max(box.width, 200) : field === 'xlabel' ? Math.max(box.width, 160) : box.width}px`,
    height: `${Math.max(box.height, minH * scale)}px`,
    fontSize: `${fontPx * scale}px`,
    ...(field === 'source' ? { lineHeight: `${20 * scale}px`, resize: 'none', padding: '2px 4px', height: `${Math.max(box.height, 2 * 20 * scale + 8)}px` } : {}),
  });
  panel.append(input);
  input.focus();
  input.select();
  let done = false;
  const finish = (save) => {
    if (done) return;
    done = true;
    if (save && xLabel != null) {
      const value = input.value.trim(), labels = { ...(xLabelOverrides.get(spec.editKey) || {}) };
      if (!value || value === xDefault) delete labels[xLabel]; else labels[xLabel] = value;
      if (Object.keys(labels).length) xLabelOverrides.set(spec.editKey, labels); else xLabelOverrides.delete(spec.editKey);
    } else if (save && legendItem) {
      const value = input.value.trim(), labels = { ...(legendLabels.get(spec.editKey) || {}) };
      if (!value || value === legendItem.defaultLabel) delete labels[seriesName];
      else labels[seriesName] = value;
      legendLabels.set(spec.editKey, labels);
    } else if (save) {
      const value = input.value.trim(), auto = prepare(autoSpec(spec))[field] || '';
      const current = { ...(textOverrides.get(spec.editKey) || {}) };
      // An empty title or source line falls back to the automatic one; an empty subtitle removes it.
      if ((field !== 'subtitle' && !value) || value === auto) delete current[field];
      else current[field] = value;
      if (Object.keys(current).length) textOverrides.set(spec.editKey, current);
      else textOverrides.delete(spec.editKey);
    }
    input.remove();
    renderChart(panel, spec);
  };
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); finish(true); }
    if (event.key === 'Escape') { event.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true));
}

// ---------- value label format ----------

function openFormatEditor(panel, spec, event) {
  panel.querySelector('.value-format')?.remove();
  const f = valueFormats.get(spec.editKey) || {};
  const box = document.createElement('div');
  box.className = 'value-format';
  box.innerHTML = `<strong>Value labels</strong>
    <label>Prefix <input type="text" data-f="prefix" placeholder="e.g. ~ or +" value="${esc(f.prefix || '')}"></label>
    <label>Suffix <input type="text" data-f="suffix" placeholder="Automatic" value="${esc(f.suffix || '')}"></label>
    <label>Decimals <select data-f="decimals"><option value="">Automatic</option>${[0, 1, 2].map((d) => `<option value="${d}"${String(f.decimals) === String(d) ? ' selected' : ''}>${d}</option>`).join('')}</select></label>
    <div class="value-format-actions"><button type="button" data-act="hide">Hide values</button><button type="button" data-act="reset">Reset</button><button type="button" data-act="done">Apply</button></div>`;
  const host = panel.getBoundingClientRect();
  panel.append(box);
  // Keep the whole box inside the panel, measured after it is drawn.
  const left = Math.min(event.clientX - host.left + panel.scrollLeft, panel.clientWidth - box.offsetWidth - 8);
  Object.assign(box.style, { left: `${Math.max(8, left)}px`, top: `${event.clientY - host.top + panel.scrollTop + 12}px` });
  box.querySelector('input').focus();
  const close = () => { box.remove(); document.removeEventListener('pointerdown', outside, true); };
  const outside = (e) => { if (!box.contains(e.target)) close(); };
  const apply = () => {
    const next = Object.fromEntries([...box.querySelectorAll('[data-f]')].map((el) => [el.dataset.f, el.value.trim()]).filter(([, v]) => v !== ''));
    if (Object.keys(next).length) valueFormats.set(spec.editKey, next); else valueFormats.delete(spec.editKey);
    close();
    renderChart(panel, spec);
  };
  box.querySelector('[data-act="done"]').addEventListener('click', apply);
  box.querySelector('[data-act="hide"]').addEventListener('click', () => {
    figureOptions.set(spec.editKey, { ...figOpts(spec), values: false, hideAll: true });
    close();
    renderChart(panel, spec);
  });
  box.querySelector('[data-act="reset"]').addEventListener('click', () => { valueFormats.delete(spec.editKey); close(); renderChart(panel, spec); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } if (e.key === 'Escape') close(); });
  setTimeout(() => document.addEventListener('pointerdown', outside, true));
}

// ---------- export ----------

let assetCache;
const toBase64 = (buffer) => {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};
async function loadChartAssets() {
  assetCache ??= (async () => {
    const fonts = await Promise.all(FONT_FILES.map(async ([family, weight, url]) => {
      const res = await fetch(url);
      if (!res.ok) return '';
      return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${toBase64(await res.arrayBuffer())}) format('woff2');}`;
    }));
    const logoRes = await fetch(LOGO_URL);
    const logo = logoRes.ok ? `data:image/svg+xml;base64,${toBase64(await logoRes.arrayBuffer())}` : LOGO_URL;
    return { fontCss: fonts.join(''), logo };
  })();
  return assetCache;
}

function download(blob, filename) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

export async function exportChart(spec, width, format = 'png') {
  const { fontCss, logo } = await loadChartAssets();
  const fig = buildFigure(prepare(spec), width, { exportMode: true, logoHref: logo, fontCss });
  const name = spec.filename || 'gem-chart';
  if (format === 'svg') {
    download(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${fig.svg}`], { type: 'image/svg+xml' }), `${name}.svg`);
    return;
  }
  const scale = 2;
  const url = URL.createObjectURL(new Blob([fig.svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'sync';
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('Chart image could not be rendered.')); img.src = url; });
    await new Promise((resolve) => setTimeout(resolve, 60)); // let embedded fonts settle
    const canvas = document.createElement('canvas');
    canvas.width = fig.width * scale;
    canvas.height = fig.height * scale;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    download(blob, `${name}.png`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------- region picker ----------
// Searchable multi-select for the regional views. Regions and groups come first (Global, then
// A–Z), then countries, then provinces and states. Typing filters the list (accents ignored),
// Enter selects the first match, Reset returns to Global, and the list closes on Escape or a
// click anywhere outside it. Selection logic and the region cap (MAX_REGIONS) stay in the app's own handler.
const normalizeName = (text) => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
let regionPickerWired = false;

// Place order: panels, legends and stacks follow the order places were picked, and the chips can
// be dragged to change it. Until someone drags, a remainder ("Global minus China") goes after the
// places it is built from.
const placeOrder = { list: [], dragged: false };
function remainderParts(name) {
  const m = String(name).match(/ (?:minus|excluding) (.+)$/);
  return m ? m[1].split(/, | and /) : null;
}
export function orderPlaces(names) {
  const chosen = new Set(names);
  placeOrder.list = placeOrder.list.filter((n) => chosen.has(n));
  names.forEach((n) => { if (!placeOrder.list.includes(n)) placeOrder.list.push(n); });
  const out = [...placeOrder.list];
  if (!placeOrder.dragged) {
    out.filter((n) => remainderParts(n)).forEach((r) => {
      const parts = remainderParts(r).filter((p) => chosen.has(p));
      if (!parts.length) return;
      out.splice(out.indexOf(r), 1);
      out.splice(Math.max(...parts.map((p) => out.indexOf(p))) + 1, 0, r);
    });
  }
  return out;
}
export function setPlaceOrder(list = [], dragged = false) { placeOrder.list = [...list]; placeOrder.dragged = !!dragged; }
export function placeOrderDragged() { return placeOrder.dragged; }

const pickerStatus = (n) => `${n} of ${MAX_REGIONS} selected${n > 1 ? ' · Drag to reorder' : ''}`;
// After the page ticks places itself (switching views, opening a link), bring the picker's count and
// chips in line with the ticked boxes.
export function refreshRegionPicker(box) {
  if (!box) return;
  const state = box.querySelector('.region-picker-status');
  if (state) state.textContent = pickerStatus(box.querySelectorAll('.region-list input:checked').length);
  renderRegionChips(box);
}
// The places currently chosen, as chips above the list: drag to reorder, × to remove.
// Chips reorder by dragging: the drop can land on a chip or anywhere in the chip area (between chips,
// past the last one, on the hint); the nearest gap in the nearest row takes it. The holder keeps the
// current names and the chip being dragged, so a redraw during a drag can't lose the drop.
function wirePlaceChipDrop(holder) {
  if (holder._dropWired) return;
  holder._dropWired = true;
  const clear = () => holder.querySelectorAll('.drop-before,.drop-after').forEach((c) => c.classList.remove('drop-before', 'drop-after'));
  const spot = (x, y) => {
    const rects = [...holder.querySelectorAll('.region-chip')].filter((c) => c.dataset.chip !== holder._dragging).map((c) => [c, c.getBoundingClientRect()]);
    if (!rects.length) return null;
    // Group the chips into rows (wrapped chips share a top edge), pick the one row nearest the pointer
    // (a tie goes to the upper row), then the gap within that row.
    const rows = [];
    rects.forEach((e) => { const row = rows.find((g) => Math.abs(g.top - e[1].top) < 4); if (row) row.items.push(e); else rows.push({ top: e[1].top, bottom: e[1].bottom, items: [e] }); });
    rows.forEach((g) => { g.bottom = Math.max(...g.items.map(([, r]) => r.bottom)); });
    rows.sort((a, b) => a.top - b.top);
    const dist = (g) => (y < g.top ? g.top - y : y > g.bottom ? y - g.bottom : 0);
    const row = rows.reduce((best, g) => (dist(g) < dist(best) ? g : best)).items.sort((a, b) => a[1].left - b[1].left);
    const hit = row.find(([, r]) => x < r.left + r.width / 2);
    return hit ? { chip: hit[0], after: false } : { chip: row.at(-1)[0], after: true };
  };
  holder.addEventListener('dragover', (e) => {
    if (holder._dragging == null) return;
    e.preventDefault();
    const s = spot(e.clientX, e.clientY);
    clear(); if (s) s.chip.classList.add(s.after ? 'drop-after' : 'drop-before');
  });
  holder.addEventListener('dragleave', (e) => { if (!holder.contains(e.relatedTarget)) clear(); });
  holder.addEventListener('drop', (e) => {
    if (holder._dragging == null) return;
    e.preventDefault();
    const dragged = holder._dragging, s = spot(e.clientX, e.clientY);
    holder._dragging = null; clear();
    if (!s) return;
    const list = holder._names.filter((n) => n !== dragged);
    list.splice(list.indexOf(s.chip.dataset.chip) + (s.after ? 1 : 0), 0, dragged);
    if (list.join('\u0001') !== holder._names.join('\u0001')) holder._onOrder(list);
  });
}
function renderRegionChips(box) {
  const holder = box.querySelector('.region-chips');
  if (!holder) return;
  const inputs = new Map([...box.querySelectorAll('.region-list input:checked')].map((i) => [i.value, i]));
  const names = orderPlaces([...inputs.keys()]);
  const several = names.length > 1;
  holder._names = names;
  holder._onOrder = (list) => { setPlaceOrder(list, true); box.dispatchEvent(new Event('change', { bubbles: true })); };
  wirePlaceChipDrop(holder);
  holder.replaceChildren(...names.map((name) => {
    const chip = document.createElement('span');
    chip.className = `region-chip${several ? ' draggable' : ''}`;
    chip.draggable = several;
    chip.dataset.place = name;
    chip.dataset.chip = name;
    chip.title = several ? 'Drag to reorder' : name;
    chip.innerHTML = `${esc(name)} <button type="button" class="region-chip-remove" title="Remove ${esc(name)}" aria-label="Remove ${esc(name)}">×</button>`;
    chip.querySelector('button').addEventListener('click', (e) => {
      e.stopPropagation();
      const input = inputs.get(name);
      input.checked = false;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    chip.addEventListener('dragstart', (e) => { holder._dragging = name; chip.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', name); });
    chip.addEventListener('dragend', () => { holder._dragging = null; chip.classList.remove('dragging'); holder.querySelectorAll('.drop-before,.drop-after').forEach((c) => c.classList.remove('drop-before', 'drop-after')); });
    return chip;
  }));
  holder.hidden = !names.length;
}

export function buildRegionOptions(geographies, countries = [], defaults = ['Global'], info = {}) {
  const label = document.querySelector('#multi-geography-wrap > span');
  if (label) label.textContent = 'Places'; // the panel's counter shows the limit ("3 of 9 selected")
  const box = document.getElementById('multi-geography-options');
  const details = box?.closest('details');
  if (!box || !details) return;
  const have = new Set(geographies), countrySet = new Set(countries), byName = (a, b) => a.localeCompare(b);
  const isSub = (g) => g.includes(' — ');
  const tree = info.tree || {}, countryRegions = info.countryRegions || {};
  const globals = ['Global', 'Global minus China', 'Global minus China and India'].filter((g) => have.has(g));
  // Regions with their subregions indented beneath them (GEM's Region and Subregion columns).
  const regionRows = Object.keys(tree).filter((r) => have.has(r)).sort(byName)
    .flatMap((r) => [[r, false], ...(tree[r] || []).filter((s) => have.has(s)).sort(byName).map((s) => [s, true])]);
  const regional = new Set(regionRows.map(([g]) => g));
  const groups = countrySet.size
    ? [
        ['Global', globals.map((g) => [g, false]), false],
        ['Regions', regionRows, false],
        ['Groups', geographies.filter((g) => !globals.includes(g) && !regional.has(g) && !countrySet.has(g) && !isSub(g)).sort(byName).map((g) => [g, false]), false],
        ['Countries and areas', geographies.filter((g) => countrySet.has(g)).sort(byName).map((g) => [g, false]), true],
        ['Provinces and states', geographies.filter(isSub).sort(byName).map((g) => [g, false]), true],
      ]
    : [['', [...globals, ...geographies.filter((g) => !globals.includes(g)).sort(byName)].map((g) => [g, false]), false]];

  const head = document.createElement('div');
  head.className = 'region-picker-head';
  head.innerHTML = `<input type="search" class="region-search" placeholder="Search, e.g. Africa or Shanxi" aria-label="Search places" autocomplete="off">${regionRows.some(([, sub]) => !sub) ? '<button type="button" class="region-reset region-all" title="Choose every world region">All regions</button>' : ''}<button type="button" class="region-reset" title="Back to Global">Reset</button>`;
  const status = document.createElement('div');
  status.className = 'region-picker-status';
  const chips = document.createElement('div');
  chips.className = 'region-chips';
  const list = document.createElement('div');
  list.className = 'region-list';
  groups.forEach(([title, items, collapsed]) => {
    if (!items.length) return;
    const section = document.createElement('div');
    section.className = 'region-group';
    if (title) {
      // Long sections start folded; the heading opens them, and a search opens any with a match.
      const heading = document.createElement(collapsed ? 'button' : 'div');
      heading.className = 'region-group-title';
      heading.textContent = collapsed ? `${title} (${items.length})` : title;
      if (collapsed) {
        heading.type = 'button';
        section.dataset.collapsed = 'true';
        heading.setAttribute('aria-expanded', 'false');
        heading.addEventListener('click', () => {
          const open = section.dataset.collapsed === 'true';
          section.dataset.collapsed = open ? 'false' : 'true';
          heading.setAttribute('aria-expanded', String(open));
        });
      }
      section.append(heading);
    }
    items.forEach(([geography, sub]) => {
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = 'checkbox';
      input.value = geography;
      input.checked = defaults.includes(geography);
      if (sub) label.className = 'region-sub';
      // A country also matches its region and subregion ("Africa" lists the African countries).
      label.dataset.search = normalizeName([geography, ...(countryRegions[geography] || [])].join(' '));
      label.append(input, document.createTextNode(geography));
      section.append(label);
    });
    list.append(section);
  });
  const empty = document.createElement('p');
  empty.className = 'region-empty';
  empty.textContent = 'No places match.';
  empty.hidden = true;
  // Status and chosen places stay in the sticky head, visible however far the list is scrolled.
  head.append(status, chips);
  box.replaceChildren(head, list, empty);
  const search = head.querySelector('.region-search');
  const updateStatus = () => {
    const n = box.querySelectorAll('.region-list input:checked').length;
    status.textContent = pickerStatus(n);
    renderRegionChips(box);
  };
  const filter = () => {
    const q = normalizeName(search.value.trim());
    let any = false;
    list.querySelectorAll('.region-group').forEach((section) => {
      let shown = 0;
      section.querySelectorAll('label').forEach((label) => {
        const match = !q || label.dataset.search.includes(q);
        label.hidden = !match;
        if (match) shown++;
      });
      section.hidden = !shown;
      section.classList.toggle('searching', !!q);
      if (shown) any = true;
    });
    empty.hidden = any;
  };
  // The search box sits inside the options container; keep its events away from the app's
  // selection handler, which listens for 'change' on that container.
  search.addEventListener('change', (event) => event.stopPropagation());
  search.addEventListener('input', filter);
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const first = [...list.querySelectorAll('label:not([hidden]) input')].find((input) => !input.checked);
    if (first) { first.click(); search.select(); }
  });
  head.querySelector('.region-all')?.addEventListener('click', () => {
    // Every world region (they don't overlap, so they stack to Global).
    const want = new Set(regionRows.filter(([, sub]) => !sub).map(([g]) => g)), inputs = [...list.querySelectorAll('input')];
    inputs.forEach((input) => { input.checked = want.has(input.value); });
    search.value = '';
    filter();
    inputs.find((input) => input.checked)?.dispatchEvent(new Event('change', { bubbles: true }));
    updateStatus();
  });
  head.querySelector('.region-reset:not(.region-all)').addEventListener('click', () => {
    const inputs = [...list.querySelectorAll('input')];
    const keep = inputs.find((input) => input.value === 'Global') || inputs[0];
    inputs.forEach((input) => { input.checked = input === keep; });
    search.value = '';
    filter();
    keep?.dispatchEvent(new Event('change', { bubbles: true }));
    updateStatus();
    search.focus();
  });
  updateStatus();

  if (regionPickerWired) return;
  regionPickerWired = true;
  const wrap = details.closest('.multi-region-picker') || details;
  box.addEventListener('change', () => box.querySelector('.region-picker-status') && setTimeout(() => {
    const n = box.querySelectorAll('.region-list input:checked').length;
    box.querySelector('.region-picker-status').textContent = pickerStatus(n);
    renderRegionChips(box);
  }));
  details.addEventListener('toggle', () => {
    const input = box.querySelector('.region-search'), state = box.querySelector('.region-picker-status');
    if (details.open) {
      if (state) state.textContent = pickerStatus(box.querySelectorAll(".region-list input:checked").length);
      input?.focus();
    } else if (input && input.value) {
      input.value = '';
      input.dispatchEvent(new Event('input'));
    }
  });
  document.addEventListener('pointerdown', (event) => { if (details.open && !wrap.contains(event.target)) details.open = false; });
  wrap.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && details.open) { details.open = false; details.querySelector('summary')?.focus(); }
  });
}

// ---------- sortable data tables ----------
// Click a column heading to sort: numbers start highest-first, text A–Z; click again to reverse.
// "Total…" rows stay pinned at the bottom. The last sort is reapplied when the same table is
// redrawn (e.g. after a filter change). Country rankings is skipped: its two side-by-side
// rankings would be scrambled by re-ordering rows.
const tableSorts = new Map(); // header signature -> { index, dir }
function cellValue(cell) {
  const text = (cell?.textContent || '').trim();
  if (!text || text === '—') return null;
  if (/^[-+]?[\d,]*\.?\d+%?$/.test(text)) return Number(text.replace(/[,%]/g, ''));
  return text;
}
function sortTableRows(table, index, dir) {
  const tbody = table.tBodies[0];
  if (!tbody) return;
  const rows = [...tbody.rows];
  const pinned = rows.filter((r) => /^total\b/i.test((r.cells[0]?.textContent || '').trim()));
  const body = rows.filter((r) => !pinned.includes(r));
  body.sort((a, b) => {
    const x = cellValue(a.cells[index]), y = cellValue(b.cells[index]);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1; // blanks last
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return dir === 'asc' ? c : -c;
  });
  tbody.append(...body, ...pinned);
  [...table.tHead.rows[0].cells].forEach((th, i) => th.setAttribute('aria-sort', i === index ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'));
}
function enhanceTable(panel) {
  const table = panel.querySelector('table');
  if (!table || table.dataset.sortable || !table.tHead || panel.closest('.status-rank-layout')) return;
  table.dataset.sortable = '1';
  const heads = [...table.tHead.rows[0].cells], signature = heads.map((th) => th.textContent).join('|');
  const heading = panel.querySelector('h3');
  if (heading && !heading.querySelector('.table-hint')) heading.insertAdjacentHTML('beforeend', ' <span class="table-hint">Click a column heading to sort</span>');
  heads.forEach((th, index) => {
    th.classList.add('sortable');
    th.tabIndex = 0;
    th.setAttribute('aria-sort', 'none');
    th.title = 'Sort by this column';
    const sort = () => {
      const current = tableSorts.get(signature);
      const numeric = [...table.tBodies[0].rows].some((r) => typeof cellValue(r.cells[index]) === 'number');
      const dir = current?.index === index ? (current.dir === 'desc' ? 'asc' : 'desc') : numeric ? 'desc' : 'asc';
      tableSorts.set(signature, { index, dir });
      sortTableRows(table, index, dir);
    };
    th.addEventListener('click', sort);
    th.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); sort(); } });
  });
  const saved = tableSorts.get(signature);
  if (saved && saved.index < heads.length) sortTableRows(table, saved.index, saved.dir);
}
function watchTables() {
  const panel = document.getElementById('table-panel');
  if (!panel) return;
  new MutationObserver(() => enhanceTable(panel)).observe(panel, { childList: true });
  enhanceTable(panel);
}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchTables);
  else watchTables();
}

// ---------------------------------------------------------------------------------------------
// Figure links: everything a page's charts remember (edited text, legend names, hidden categories,
// colours, options, axes, rankings settings, place order), packed into a link a colleague can open.
// The app adds its own part (page, filters, places, statuses) and supplies the link handler.
const FIGURE_STORES = { hiddenSeries, textOverrides, displayModes, gridLayouts, hiddenPlaces, rankTopN, rankPeriod, rankShow, rankNamed, rankLayout, figureOptions, xLabelOverrides, axisPrefs, measureHidden, valueFormats, legendLabels, legendHidden, colourChoices };
const ofPage = (key, page) => String(key) === page || String(key).startsWith(`${page}:`);
let figureLinkHandler = null;
export function enableFigureLinks(handler) { figureLinkHandler = handler; }
export function exportFigureState(page) {
  const out = {};
  Object.entries(FIGURE_STORES).forEach(([name, store]) => {
    const entries = [...store].filter(([key]) => ofPage(key, page)).map(([key, value]) => [key, value instanceof Set ? { $set: [...value] } : value]);
    if (entries.length) out[name] = entries;
  });
  out.placeOrder = { list: [...placeOrder.list], dragged: placeOrder.dragged };
  return out;
}
export function importFigureState(state, page) {
  Object.entries(FIGURE_STORES).forEach(([name, store]) => {
    [...store.keys()].filter((key) => ofPage(key, page)).forEach((key) => store.delete(key));
    (state?.[name] || []).forEach(([key, value]) => store.set(key, value && Array.isArray(value.$set) ? new Set(value.$set) : value));
  });
  if (state?.placeOrder) setPlaceOrder(state.placeOrder.list || [], state.placeOrder.dragged);
}
const toB64 = (bytes) => { let bin = ''; new Uint8Array(bytes).forEach((b) => { bin += String.fromCharCode(b); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64 = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
// Compressed where the browser can ("z…"), plain JSON otherwise ("j…").
export async function encodeFigure(state) {
  const json = JSON.stringify(state);
  try {
    const buf = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
    return `z${toB64(buf)}`;
  } catch { return `j${toB64(new TextEncoder().encode(json))}`; }
}
export async function decodeFigure(code) {
  const bytes = fromB64(String(code).slice(1));
  const text = code[0] === 'z' ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(bytes);
  return JSON.parse(text);
}
// The link, ready to copy: copied straight away where the browser allows, otherwise selected.
export function showFigureLink(panel, url, note = '') {
  panel.querySelectorAll('.value-format').forEach((el) => el.remove());
  const box = document.createElement('div');
  box.className = 'value-format figure-link';
  box.innerHTML = `<strong>Link to this figure</strong><input type="text" readonly value="${esc(url)}"><span class="figure-link-status"></span>${note ? `<small>${esc(note)}</small>` : ''}<div class="value-format-actions"><button type="button" data-act="copy">Copy link</button><button type="button" data-act="close">Close</button></div>`;
  panel.append(box);
  const input = box.querySelector('input'), status = box.querySelector('.figure-link-status');
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); status.textContent = 'Copied to the clipboard.'; return; } catch { /* sandboxed frames may refuse */ }
    input.focus(); input.select();
    try { status.textContent = document.execCommand('copy') ? 'Copied to the clipboard.' : 'Press Ctrl+C or ⌘C to copy.'; } catch { status.textContent = 'Press Ctrl+C or ⌘C to copy.'; }
  };
  box.querySelector('[data-act="copy"]').addEventListener('click', copy);
  const close = () => { box.remove(); document.removeEventListener('pointerdown', outside, true); };
  const outside = (event) => { if (!box.contains(event.target)) close(); };
  box.querySelector('[data-act="close"]').addEventListener('click', close);
  box.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
  setTimeout(() => document.addEventListener('pointerdown', outside, true));
  input.addEventListener('focus', () => input.select());
  copy();
}

// ---------- PDF brief ----------
// A multi-page A4 PDF built in the browser with no library: each page is drawn as one SVG (header,
// key numbers, the figures exactly as exported, tables, notes), rasterised to JPEG and wrapped in
// a minimal PDF. Text is not selectable, but the figures keep GEM's fonts, colours and edits.
const BRIEF_W = 1190, BRIEF_H = 1684, BRIEF_M = 64; // A4 at two units per point

function fitText(text, size, weight, family, maxWidth) {
  let s = String(text ?? '');
  if (textWidth(s, size, weight, family) <= maxWidth) return s;
  while (s.length > 1 && textWidth(`${s}…`, size, weight, family) > maxWidth) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

function pdfFromJpegs(pages, title) {
  const enc = new TextEncoder(), parts = [], offsets = [];
  let pos = 0;
  const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); pos += b.length; };
  const obj = (n, ...body) => { offsets[n] = pos; push(`${n} 0 obj\n`); body.forEach(push); push('\nendobj\n'); };
  const pdfText = (s) => `(${String(s).replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, (c) => `\\${c}`)})`;
  push('%PDF-1.4\n%âãÏÓ\n');
  const n = pages.length, kids = pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  pages.forEach((p, i) => {
    const pg = 3 + 3 * i, content = `q 595.28 0 0 841.89 0 0 cm /Im0 Do Q`;
    obj(pg, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${pg + 2} 0 R >> >> /Contents ${pg + 1} 0 R >>`);
    obj(pg + 1, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    obj(pg + 2, `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`, p.bytes, '\nendstream');
  });
  const info = 3 + 3 * n;
  obj(info, `<< /Title ${pdfText(title)} /Producer (Global Energy Monitor) >>`);
  const xref = pos;
  push(`xref\n0 ${info + 1}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size ${info + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

async function svgToJpeg(svg, width, height, scale = 1.25) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'sync';
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('A page of the brief could not be rendered.')); img.src = url; });
    await new Promise((resolve) => setTimeout(resolve, 60));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    return { bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height };
  } finally { URL.revokeObjectURL(url); }
}

// brief: {title, subtitle, cards:[{label,value}], specs:[spec], table:{title, columns:[{key,label,width,align}], rows, note}, notes, footer, filename}
// The page measures text to wrap and fit it; the brief embeds GEM's fonts, so the page must have
// them loaded too or lines measured in a fallback font overrun.
let briefFonts;
function ensureBriefFonts() {
  briefFonts ??= Promise.all(FONT_FILES.map(([family, weight, url]) => {
    try { const face = new FontFace(family, `url(${url})`, { weight }); document.fonts.add(face); return face.load().catch(() => null); } catch { return null; }
  }));
  return briefFonts;
}

export async function exportBrief(brief) {
  await ensureBriefFonts();
  const { fontCss, logo } = await loadChartAssets();
  const CW = BRIEF_W - 2 * BRIEF_M, bottom = BRIEF_H - BRIEF_M - 40;
  const blocks = [];
  // Header: title and subtitle, logo on the right.
  {
    const logoH = 52, logoW = logoH * LOGO_RATIO, lines = wrapText(brief.title, 44, 700, HEAD, CW - logoW - 32);
    let s = logoSvg(CW - logoW, 0, logoH), y = 0;
    lines.forEach((l, i) => { s += `<text x="0" y="${44 + i * 54}" style="font:700 44px '${HEAD}';fill:#002430">${esc(l)}</text>`; });
    y = 44 + (lines.length - 1) * 54 + 18;
    wrapText(brief.subtitle, 20, 400, HEAD, CW).forEach((l) => { y += 28; s += `<text x="0" y="${y}" style="font:400 20px '${HEAD}';fill:#5B6B70">${esc(l)}</text>`; });
    blocks.push({ h: y + 16, svg: s });
  }
  // Key numbers: a grid of four columns.
  if (brief.cards?.length) {
    const cols = 4, gap = 16, cw = (CW - gap * (cols - 1)) / cols, ch = 104;
    let s = '';
    brief.cards.forEach((c, i) => {
      const x = (i % cols) * (cw + gap), y = Math.floor(i / cols) * (ch + gap);
      s += `<rect x="${r1(x)}" y="${y}" width="${r1(cw)}" height="${ch}" fill="#EEF3F4"/>`;
      s += `<text x="${r1(x + 16)}" y="${y + 50}" style="font:700 30px '${HEAD}';fill:#002430">${esc(fitText(c.value, 30, 700, HEAD, cw - 32))}</text>`;
      wrapText(c.label, 15, 400, HEAD, cw - 32).slice(0, 2).forEach((l, k) => { s += `<text x="${r1(x + 16)}" y="${y + 76 + k * 19}" style="font:400 15px '${HEAD}';fill:#5B6B70">${esc(l)}</text>`; });
    });
    const rows = Math.ceil(brief.cards.length / cols);
    blocks.push({ h: rows * ch + (rows - 1) * gap + 40, svg: s });
  }
  // Figures, as exported (without their own logo; the header carries it).
  for (const spec of brief.specs || []) {
    const fig = buildFigure(prepare(resolveSpec(spec)), CW, { exportMode: true, logoHref: '', fontCss });
    const maxH = bottom - BRIEF_M, k = fig.height > maxH ? maxH / fig.height : 1;
    const inner = fig.svg.replace(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" class="gem-chart" viewBox="([^"]+)" width="[^"]+" height="[^"]+"/, `<svg viewBox="$1" width="${r1(fig.width * k)}" height="${r1(fig.height * k)}"`);
    blocks.push({ h: fig.height * k + 44, svg: inner, nested: true, rule: true });
  }
  // Table, split across pages with its header repeated.
  if (brief.table?.rows?.length) {
    const t = brief.table, rowH = 30, head = 64;
    const header = (y0) => {
      let s = `<text x="0" y="${y0 + 26}" style="font:700 24px '${HEAD}';fill:#002430">${esc(t.title)}</text>`;
      let x = 0;
      t.columns.forEach((c) => { s += `<text x="${r1(c.align === 'end' ? x + c.width - 8 : x)}" y="${y0 + 56}" text-anchor="${c.align === 'end' ? 'end' : 'start'}" style="font:600 15px '${BODY}';fill:#5B6B70">${esc(c.label)}</text>`; x += c.width; });
      return s + `<line x1="0" x2="${CW}" y1="${y0 + head}" y2="${y0 + head}" stroke="#3A4A50" stroke-width="1.5"/>`;
    };
    const rowSvg = (r, y0) => {
      let s = '', x = 0;
      t.columns.forEach((c) => {
        const v = c.format ? c.format(r[c.key]) : String(r[c.key] ?? '');
        s += `<text x="${r1(c.align === 'end' ? x + c.width - 8 : x)}" y="${y0 + 21}" text-anchor="${c.align === 'end' ? 'end' : 'start'}" style="font:400 15px '${BODY}';fill:#3A4A50">${esc(fitText(v, 15, 400, BODY, c.width - 12))}</text>`;
        x += c.width;
      });
      return s + `<line x1="0" x2="${CW}" y1="${y0 + rowH}" y2="${y0 + rowH}" stroke="#DCE3E5" stroke-width="1"/>`;
    };
    let chunk = [];
    const flush = () => { if (!chunk.length) return; const rows = chunk; blocks.push({ h: head + rows.length * rowH + 30, svg: header(0) + rows.map((r, i) => rowSvg(r, head + i * rowH)).join('') }); chunk = []; };
    const perPage = Math.floor((bottom - BRIEF_M - head - 30) / rowH);
    t.rows.forEach((r) => { chunk.push(r); if (chunk.length === perPage) flush(); });
    flush();
    if (t.note) blocks.push({ h: 0, svg: '', note: t.note });
  }
  const noteText = [brief.table?.note, brief.notes].filter(Boolean).join(' ');
  if (noteText) {
    const lines = wrapText(noteText, 15, 400, HEAD, CW);
    blocks.push({ h: lines.length * 22 + 12, svg: lines.map((l, i) => `<text x="0" y="${18 + i * 22}" style="font:400 15px '${HEAD}';fill:#5B6B70">${esc(l)}</text>`).join('') });
  }
  // Flow the blocks onto pages.
  const pages = [];
  let page = [], y = BRIEF_M;
  for (const b of blocks.filter((x) => x.h > 0)) {
    if (page.length && y + b.h > bottom) { pages.push(page); page = []; y = BRIEF_M; }
    page.push({ ...b, y }); y += b.h;
  }
  if (page.length) pages.push(page);
  const out = [];
  for (let i = 0; i < pages.length; i++) {
    const body = pages[i].map((b) => (b.nested
      ? `<g transform="translate(${BRIEF_M},${r1(b.y + 20)})">${b.svg}</g>${b.rule ? `<line x1="${BRIEF_M}" x2="${BRIEF_W - BRIEF_M}" y1="${r1(b.y + 4)}" y2="${r1(b.y + 4)}" stroke="#DCE3E5" stroke-width="1.5"/>` : ''}`
      : `<g transform="translate(${BRIEF_M},${r1(b.y)})">${b.svg}</g>`)).join('');
    const foot = `<text x="${BRIEF_M}" y="${BRIEF_H - BRIEF_M + 8}" style="font:400 14px '${HEAD}';fill:#5B6B70">${esc(brief.footer || '')}</text><text x="${BRIEF_W - BRIEF_M}" y="${BRIEF_H - BRIEF_M + 8}" text-anchor="end" style="font:400 14px '${HEAD}';fill:#5B6B70">${i + 1} / ${pages.length}</text>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BRIEF_W} ${BRIEF_H}" width="${BRIEF_W}" height="${BRIEF_H}">${svgStyle(fontCss)}<rect width="${BRIEF_W}" height="${BRIEF_H}" fill="#FFFFFF"/>${body}${foot}</svg>`;
    out.push(await svgToJpeg(svg, BRIEF_W, BRIEF_H));
  }
  download(pdfFromJpegs(out, brief.title), `${brief.filename || 'gem-brief'}.pdf`);
  return out.length;
}
