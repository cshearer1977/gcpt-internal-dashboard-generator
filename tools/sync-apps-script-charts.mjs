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
const rootHtml = read('index.html');
const section = (source, start, end, label) => {
  const from = source.indexOf(start), to = source.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error(`Could not find ${label}.`);
  return source.slice(from, to);
};
const filterMarkup = section(rootHtml, '<section class="filter-bar"', '</section>', 'filter markup') + '</section>';
const regionStyle = rootHtml.match(/<style>\.multi-region-picker[\s\S]*?<\/style>/)?.[0];
if (!regionStyle) throw new Error('Could not find the region-picker styles.');
const uploadStyle = rootHtml.match(/<style>\.file-field input\{position:static[\s\S]*?<\/style>/)?.[0];
if (!uploadStyle) throw new Error('Could not find the upload-control styles.');
const initializeTail = section(app, '  progress.hidden=true;setup.hidden=true;dashboard.hidden=false;', '\n}\n\nconst filterIds=', 'dashboard initialization') + '\n}';
const filterCode = section(app, 'const filterIds=', 'function draw(data){', 'filter behavior');
const drawCode = section(app, 'function draw(data){', "$('#try-again').onclick", 'dashboard rendering');
const queryCode = section(read('worker.mjs'), 'async function query(message){', '\nself.onmessage=', 'worker query');

const outputPath = path.join(root, 'apps-script/Index.html');
let html = fs.readFileSync(outputPath, 'utf8');
html = html
  .replace(/\n?<!-- BEGIN GENERATED CHART CSS -->[\s\S]*?<!-- END GENERATED CHART CSS -->\n?/g, '\n')
  .replace(/\n?\/\* BEGIN GENERATED CHART JS \*\/[\s\S]*?\/\* END GENERATED CHART JS \*\/\n?/g, '\n')
  .replace(/\n?\s*(?:let activityLegendSelection = null;|activityLegendSelection = null;)\n?/g, '\n');

html = html.replace(/<style>\.multi-region-picker[\s\S]*?<\/style>/, regionStyle);
html = html.replace(/\n?\s*<style>\.file-field(?: input)?\{position:(?:relative|static)[\s\S]*?<\/style>/, '');
html = html.replace('</head>', `  ${uploadStyle}\n</head>`);
html = html.replace(/<section class="filter-bar"[\s\S]*?<\/section>/, filterMarkup);
if (!html.includes('let tableSortState = {};')) {
  html = html.replace('let viewGeographyState = {};', 'let viewGeographyState = {};\nlet tableSortState = {};');
}

const initStart = html.indexOf('  progress.hidden=true;setup.hidden=true;dashboard.hidden=false;');
const initEnd = html.indexOf('\n}\n\nconst filterIds=', initStart);
if (initStart < 0 || initEnd < 0) throw new Error('Could not find Apps Script dashboard initialization.');
html = html.slice(0, initStart) + initializeTail + html.slice(initEnd + 2);

const filterStart = html.indexOf('const filterIds=');
const filterEnd = html.indexOf('function draw(data){', filterStart);
if (filterStart < 0 || filterEnd < 0) throw new Error('Could not find Apps Script filter behavior.');
html = html.slice(0, filterStart) + filterCode + html.slice(filterEnd);

const inlineDrawStart = html.indexOf('function draw(data){');
const inlineDrawEnd = html.indexOf("$('#try-again').onclick", inlineDrawStart);
if (inlineDrawStart < 0 || inlineDrawEnd < 0) throw new Error('Could not find Apps Script dashboard rendering.');
html = html.slice(0, inlineDrawStart) + drawCode + html.slice(inlineDrawEnd);

const assetsPattern = /(<script type="application\/json" id="gcpt-assets">)([\s\S]*?)(<\/script>)/;
const assetsMatch = html.match(assetsPattern);
if (!assetsMatch) throw new Error('Could not find embedded Apps Script assets.');
const assets = JSON.parse(assetsMatch[2]);
const hostedQueryStart = assets.workerSource.indexOf('async function query(message){');
const hostedQueryEnd = assets.workerSource.indexOf('\n// Python queries share one interpreter', hostedQueryStart);
if (hostedQueryStart < 0 || hostedQueryEnd < 0) throw new Error('Could not find the hosted worker query.');
assets.workerSource = assets.workerSource.slice(0, hostedQueryStart) + queryCode + assets.workerSource.slice(hostedQueryEnd);
html = html.replace(assetsPattern, `$1${JSON.stringify(assets)}$3`);

html = html.replace(
  '</head>',
  `<!-- BEGIN GENERATED CHART CSS -->\n<style>\n${chartCss}\n</style>\n<!-- END GENERATED CHART CSS -->\n</head>`,
);
html = html.replace(
  '<script type="module">',
  `<script type="module">\n/* BEGIN GENERATED CHART JS */\n${chartJs}\n/* END GENERATED CHART JS */`,
);
html = html.replace(/Release 2026\.12\.(?:1\.18|2\.[123])/g, 'Release 2026.12.2.4');

fs.writeFileSync(outputPath, html);
console.log(`Updated ${path.relative(root, outputPath)}`);
