import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const dataUrl = (relative, mime) =>
  `data:${mime};base64,${fs.readFileSync(path.join(root, relative)).toString('base64')}`;

const chartCss = read('charts.css');
let chartJs = read('charts.js').replace(/^export\s+/gm, '');
const embeddedAssets = new Map([
  ['assets/gem-logo.svg', dataUrl('assets/gem-logo.svg', 'image/svg+xml')],
  ['assets/fonts/barlow-semi-condensed-400.woff2', dataUrl('assets/fonts/barlow-semi-condensed-400.woff2', 'font/woff2')],
  ['assets/fonts/barlow-semi-condensed-600.woff2', dataUrl('assets/fonts/barlow-semi-condensed-600.woff2', 'font/woff2')],
  ['assets/fonts/plus-jakarta-sans-400.woff2', dataUrl('assets/fonts/plus-jakarta-sans-400.woff2', 'font/woff2')],
  ['assets/fonts/plus-jakarta-sans-700.woff2', dataUrl('assets/fonts/plus-jakarta-sans-700.woff2', 'font/woff2')],
]);
for (const [source, embedded] of embeddedAssets) chartJs = chartJs.replaceAll(source, embedded);

const app = read('app.js');
const drawStart = app.indexOf('function draw(data){');
const drawEnd = app.indexOf('function drawTable(', drawStart);
if (drawStart < 0 || drawEnd < 0) throw new Error('Could not find the dashboard chart-rendering section.');
const drawCode = app.slice(drawStart, drawEnd);

const outputPath = path.join(root, 'apps-script/Index.html');
let html = fs.readFileSync(outputPath, 'utf8');
html = html
  .replace(/\n?<!-- BEGIN GENERATED CHART CSS -->[\s\S]*?<!-- END GENERATED CHART CSS -->\n?/g, '\n')
  .replace(/\n?\/\* BEGIN GENERATED CHART JS \*\/[\s\S]*?\/\* END GENERATED CHART JS \*\/\n?/g, '\n')
  .replace(/\n?\s*(?:let activityLegendSelection = null;|activityLegendSelection = null;)\n?/g, '\n');

const inlineDrawStart = html.indexOf('function draw(data){');
const inlineDrawEnd = html.indexOf('function drawTable(', inlineDrawStart);
if (inlineDrawStart < 0 || inlineDrawEnd < 0) throw new Error('Could not find the Apps Script chart-rendering section.');
html = html.slice(0, inlineDrawStart) + drawCode + html.slice(inlineDrawEnd);

html = html.replace(
  '</head>',
  `<!-- BEGIN GENERATED CHART CSS -->\n<style>\n${chartCss}\n</style>\n<!-- END GENERATED CHART CSS -->\n</head>`,
);
html = html.replace(
  '<script type="module">',
  `<script type="module">\n/* BEGIN GENERATED CHART JS */\n${chartJs}\n/* END GENERATED CHART JS */`,
);
html = html.replace(/Release 2026\.12\.1\.18/g, 'Release 2026.12.2.1');

fs.writeFileSync(outputPath, html);
console.log(`Updated ${path.relative(root, outputPath)}`);
