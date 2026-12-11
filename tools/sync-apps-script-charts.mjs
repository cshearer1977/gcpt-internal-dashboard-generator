import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const dataUrl = (relative, mime) =>
  `data:${mime};base64,${fs.readFileSync(path.join(root, relative)).toString('base64')}`;

const chartCss = read('charts.css');
const landingCss = read('landing.css');
// The landing page (#setup) is shared: index.html is the source; the internal site starts it hidden.
const setupMatch = read('index.html').match(/<section id="setup"[\s\S]*?\n    <\/section>\n/);
if (!setupMatch) throw new Error('Could not find the landing page section in index.html.');
const setupHtml = setupMatch[0].replace('<section id="setup" class="hero builder">', '<section id="setup" class="hero builder" hidden>');
let chartJs = read('charts.js').replace(/^export\s+/gm, '');
// Dashboard controls (Compare: Regions | Statuses) ship in the same generated block.
chartJs += `\n${read('dashboard-controls.js').replace(/^export\s+/gm, '')}`;
const embeddedAssets = new Map([
  ['assets/gem-logo.svg', dataUrl('assets/gem-logo.svg', 'image/svg+xml')],
  ['assets/fonts/barlow-semi-condensed-400.woff2', dataUrl('assets/fonts/barlow-semi-condensed-400.woff2', 'font/woff2')],
  ['assets/fonts/barlow-semi-condensed-600.woff2', dataUrl('assets/fonts/barlow-semi-condensed-600.woff2', 'font/woff2')],
  ['assets/fonts/plus-jakarta-sans-400.woff2', dataUrl('assets/fonts/plus-jakarta-sans-400.woff2', 'font/woff2')],
  ['assets/fonts/plus-jakarta-sans-700.woff2', dataUrl('assets/fonts/plus-jakarta-sans-700.woff2', 'font/woff2')],
]);
for (const [source, embedded] of embeddedAssets) chartJs = chartJs.replaceAll(source, embedded);

const app = read('app.js');
const worker = read('worker.mjs');
const gcptBuildStart = worker.indexOf('async function buildGcpt(message){');
const gcptBuildEnd = worker.indexOf('async function build(message){', gcptBuildStart);
if (gcptBuildStart < 0 || gcptBuildEnd < 0) throw new Error('Could not find the GCPT builder worker block.');
const gcptBuildCode = worker.slice(gcptBuildStart, gcptBuildEnd);
const metadataStart = worker.indexOf("'change_categories':");
const metadataEnd = worker.indexOf("'addition_years':", metadataStart);
const statusChangesStart = worker.indexOf("elif view=='status_changes':");
const statusChangesEnd = worker.indexOf("elif view in ['additions_retirements','planned_retirements']:", statusChangesStart);
if ([metadataStart, metadataEnd, statusChangesStart, statusChangesEnd].some((i) => i < 0)) throw new Error('Could not find permit-aware status changes blocks.');
const metadataCode = worker.slice(metadataStart, metadataEnd);
const statusChangesCode = worker.slice(statusChangesStart, statusChangesEnd);
// Countries by status / by changes: the hosted worker runs the same block as worker.mjs.
const countryStart = worker.indexOf("elif view in ['status_all','changes_all']:");
const countryEnd = worker.indexOf('json.dumps(result)', countryStart);
if (countryStart < 0 || countryEnd < 0) throw new Error('Could not find the countries-by-status block.');
const countryCode = worker.slice(countryStart, countryEnd);
const coverageStartMarker = '# Which units each geography covers';
const coverageStart = worker.indexOf(coverageStartMarker);
const coverageEnd = worker.indexOf("if release_half=='H1'", coverageStart);
if (coverageStart < 0 || coverageEnd < 0) throw new Error('Could not find geography coverage metadata.');
const coverageCode = worker.slice(coverageStart, coverageEnd);
const drawStart = app.indexOf('function draw(data){');
const drawEnd = app.indexOf('function drawTable(', drawStart);
if (drawStart < 0 || drawEnd < 0) throw new Error('Could not find the dashboard chart-rendering section.');
const drawCode = app.slice(drawStart, drawEnd);

const outputPath = path.join(root, 'apps-script/Index.html');
let html = fs.readFileSync(outputPath, 'utf8');
html = html
  .replace(/\n?<!-- BEGIN GENERATED CHART CSS -->[\s\S]*?<!-- END GENERATED CHART CSS -->\n?/g, '\n')
  .replace(/\n?<!-- BEGIN GENERATED LANDING CSS -->[\s\S]*?<!-- END GENERATED LANDING CSS -->\n?/g, '\n')
  .replace(/<section id="setup"[\s\S]*?\n    <\/section>\n/, () => setupHtml)
  .replace(/\n?\/\* BEGIN GENERATED CHART JS \*\/[\s\S]*?\/\* END GENERATED CHART JS \*\/\n?/g, '\n')
  .replace(/\n?\s*(?:let activityLegendSelection = null;|activityLegendSelection = null;)\n?/g, '\n');

const assetsPattern = /(<script type="application\/json" id="gcpt-assets">)([\s\S]*?)(<\/script>)/;
const assetsMatch = html.match(assetsPattern);
if (!assetsMatch) throw new Error('Could not find embedded Apps Script assets.');
const assets = JSON.parse(assetsMatch[2]);
assets.builder = read('python/build_gcpt_dashboard.py');
assets.statusKey = read('data/status changes key.csv');
assets.gcptBuilder = read('python/build_gcpt.py');
assets.gcptRelease = read('python/release_workbook.py');
assets.gcptAbout = read('data/gcpt_about.json');
const hostedGcptStart = assets.workerSource.indexOf('async function buildGcpt(message){');
const hostedBuildStart = assets.workerSource.indexOf('async function build(message){');
if (hostedBuildStart < 0) throw new Error('Could not find the hosted dashboard builder.');
if (hostedGcptStart >= 0) {
  assets.workerSource = assets.workerSource.slice(0, hostedGcptStart) + gcptBuildCode + assets.workerSource.slice(hostedBuildStart);
} else {
  assets.workerSource = assets.workerSource.slice(0, hostedBuildStart) + gcptBuildCode + assets.workerSource.slice(hostedBuildStart);
}
// Normalize the handler before adding it so repeated syncs stay idempotent.
assets.workerSource = assets.workerSource.replace(
  /^\s*if \(data\.type === 'buildGcpt'\) jobs = jobs\.then\(\(\) => buildGcpt\(data\)\);\n/gm,
  '',
).replace(
  "  if (data.type === 'build') jobs = jobs.then(() => build(data));",
  "  if (data.type === 'buildGcpt') jobs = jobs.then(() => buildGcpt(data));\n  if (data.type === 'build') jobs = jobs.then(() => build(data));",
);
if (!assets.workerSource.includes("data.type === 'buildGcpt'")) throw new Error('Could not register the hosted GCPT build message.');
const hostedCoverageStart = assets.workerSource.indexOf('# Which places each geography covers');
const currentCoverageStart = assets.workerSource.indexOf(coverageStartMarker);
const replaceCoverageStart = hostedCoverageStart >= 0 ? hostedCoverageStart : currentCoverageStart;
const hostedCoverageEnd = assets.workerSource.indexOf("if release_half=='H1'", replaceCoverageStart);
if (replaceCoverageStart < 0 || hostedCoverageEnd < 0) throw new Error('Could not find hosted geography coverage metadata.');
assets.workerSource = assets.workerSource.slice(0, replaceCoverageStart) + coverageCode + assets.workerSource.slice(hostedCoverageEnd);
{
  const ws = assets.workerSource;
  let hs = ws.indexOf("elif view in ['status_all','changes_all']:");
  if (hs < 0) hs = ws.indexOf("elif view=='status_all':");
  const he = ws.indexOf('json.dumps(result)', hs);
  if (hs < 0 || he < 0) throw new Error('Could not find the hosted countries-by-status block.');
  assets.workerSource = ws.slice(0, hs) + countryCode + ws.slice(he);
}
const hostedMetadataStart = assets.workerSource.indexOf("'change_categories':");
const hostedMetadataEnd = assets.workerSource.indexOf("'addition_years':", hostedMetadataStart);
const hostedStatusChangesStart = assets.workerSource.indexOf("elif view=='status_changes':");
const hostedStatusChangesEnd = assets.workerSource.indexOf("elif view in ['additions_retirements','planned_retirements']:", hostedStatusChangesStart);
if ([hostedMetadataStart, hostedMetadataEnd, hostedStatusChangesStart, hostedStatusChangesEnd].some((i) => i < 0)) throw new Error('Could not find hosted permit-aware status changes blocks.');
assets.workerSource = assets.workerSource.slice(0, hostedMetadataStart) + metadataCode + assets.workerSource.slice(hostedMetadataEnd);
const refreshedStatusStart = assets.workerSource.indexOf("elif view=='status_changes':");
const refreshedStatusEnd = assets.workerSource.indexOf("elif view in ['additions_retirements','planned_retirements']:", refreshedStatusStart);
assets.workerSource = assets.workerSource.slice(0, refreshedStatusStart) + statusChangesCode + assets.workerSource.slice(refreshedStatusEnd);
assets.workerSource = assets.workerSource.replace(
  /'new_ids':summary\['new_ids'\],'missing_ids':summary\['missing_ids'\],'publish_ready':summary\['publish_ready'\](?:,\n'status_history_qa':summary\.get\('status_history_qa',\[\]\))?\}\)/,
  "'new_ids':summary['new_ids'],'missing_ids':summary['missing_ids'],'publish_ready':summary['publish_ready'],\n'status_history_qa':summary.get('status_history_qa',[])})",
);
if (!assets.workerSource.includes("'status_history_qa':summary.get('status_history_qa',[])")) throw new Error('Could not add hosted status-history QA metadata.');
// Closure commitments needs these unit-level fields in the compact published release. Older
// releases did not retain them, so the viewer schema must advance with this addition.
const releaseColumnAnchor = "                  'Combustion technology', 'Capacity (MW)', 'Permit Parsed',\n                  'Country/Area',";
const releaseColumns = "                  'Combustion technology', 'Capacity (MW)', 'Permit Parsed',\n                  'Planned retirement', 'Coal phaseout commitment', 'Net-zero commitment',\n                  'Country/Area',";
if (!assets.workerSource.includes("'Coal phaseout commitment', 'Net-zero commitment',\n                  'Country/Area'")) {
  if (!assets.workerSource.includes(releaseColumnAnchor)) throw new Error('Could not find the published unit-column list.');
  assets.workerSource = assets.workerSource.replace(releaseColumnAnchor, releaseColumns);
}
const schemaAssignment = "# Increment this whenever published viewers require newly retained fields or aggregates.\nrelease_summary['viewer_schema'] = 3\n";
const schemaGuard = "    if (summary.viewer_schema !== 3) {\n      throw new Error('This published dashboard was created by an older version. Use New update, rebuild it from the two source files, and publish it again.');\n    }\n";
// Normalize first so running this sync repeatedly produces byte-for-byte identical output.
assets.workerSource = assets.workerSource
  .replace(/# Increment this whenever published viewers require newly retained fields or aggregates\.\nrelease_summary\['viewer_schema'\] = \d+\n/g, '')
  .replace(/    if \(summary\.viewer_schema !== \d+\) \{\n      throw new Error\('This published dashboard was created by an older version\. Use New update, rebuild it from the two source files, and publish it again\.'\);\n    \}\n/g, '')
  .replace(
    "]}\n(out/'release_summary.json').write_text(json.dumps(release_summary))",
    `]}\n${schemaAssignment}(out/'release_summary.json').write_text(json.dumps(release_summary))`,
  )
  .replace(
    "    if (summary.latest_period !== period || summary.publish_ready !== true) {",
    `${schemaGuard}    if (summary.latest_period !== period || summary.publish_ready !== true) {`,
  );
// Releases published before "All proposed"/"All development" were renamed are read with the new names.
const rankRead = "rank=pd.read_csv(out/'status_rank_data.csv', dtype={'period':str})\n";
const renameStart = worker.indexOf('# Releases built before the rename');
const renameCode = worker.slice(renameStart, worker.indexOf("activity=pd.read_csv", renameStart));
if (renameStart < 0) throw new Error('Could not find the status rename block.');
const unitsRead = "units=pd.read_csv(out/'units_dashboard.csv')\n";
const changeStart = worker.indexOf('# Releases built before the status-change rename');
if (changeStart < 0) throw new Error('Could not find the status-change rename block.');
const changeCode = worker.slice(changeStart, worker.indexOf('activity=activity.rename(columns=_renamed_changes)\n', changeStart) + 'activity=activity.rename(columns=_renamed_changes)\n'.length);
if (!assets.workerSource.includes('# Releases built before the status-change rename')) {
  if (!assets.workerSource.includes(unitsRead)) throw new Error('Could not find where the hosted worker reads units.');
  assets.workerSource = assets.workerSource.replace(unitsRead, unitsRead + changeCode);
}
if (!assets.workerSource.includes('# Releases built before the rename')) {
  if (!assets.workerSource.includes(rankRead)) throw new Error('Could not find where the hosted worker reads rankings.');
  assets.workerSource = assets.workerSource.replace(rankRead, rankRead + renameCode);
}
// Activity by year: the hosted worker takes the chosen change categories too (outside the synced blocks).
assets.workerSource = assets.workerSource
  .replace("categories=['Newly proposed','Re-proposed','Permitted','Started construction','Resumed construction','Started operating','Retired','Cancelled'];",
    "categories=[c for c in (q.get('activity_categories') or []) if isinstance(c,str)] or ['Newly proposed','Re-proposed','Permitted','Started construction','Resumed construction','Started operating','Retired','Cancelled'];")
  .replace("    d.loc[d.category.eq('Retired'),'value']=d.loc[d.category.eq('Retired'),'value'].abs()\n",
    "    d['value']=d['value'].abs() # activity counts size, so retirements (stored negative) add up like the rest\n");
if (!assets.workerSource.includes("q.get('activity_categories')")) throw new Error('Could not update the hosted Activity by year worker.');
html = html.replace(assetsPattern, `$1${JSON.stringify(assets)}$3`);

const inlineDrawStart = html.indexOf('function draw(data){');
const inlineDrawEnd = html.indexOf('function drawTable(', inlineDrawStart);
if (inlineDrawStart < 0 || inlineDrawEnd < 0) throw new Error('Could not find the Apps Script chart-rendering section.');
html = html.slice(0, inlineDrawStart) + drawCode + html.slice(inlineDrawEnd);

html = html.replace(
  '</head>',
  `<!-- BEGIN GENERATED CHART CSS -->\n<style>\n${chartCss}\n</style>\n<!-- END GENERATED CHART CSS -->\n<!-- BEGIN GENERATED LANDING CSS -->\n<style>\n${landingCss}\n</style>\n<!-- END GENERATED LANDING CSS -->\n</head>`,
);
html = html.replace(
  '<script type="module">',
  `<script type="module">\n/* BEGIN GENERATED CHART JS */\n${chartJs}\n/* END GENERATED CHART JS */`,
);
html = html.replace(/Release 2026\.12\.[\d.]+/g, 'Release 2026.12.11.124');

// The hosted copy's own app code and worker use the renamed combined statuses too.
html = html.replaceAll('All proposed', 'Pre-construction').replaceAll('All development', 'Active pipeline');
for (const [from, to] of [['New + Revived Proposed', 'Proposed (new or revived)'], ['Revived proposed', 'Re-proposed'], ['Proposal regressed', 'Proposal moved back'], ['Newly operating', 'Started operating'], ['Revived operation', 'Resumed operating']]) html = html.replaceAll(from, to);
fs.writeFileSync(outputPath, html);
console.log(`Updated ${path.relative(root, outputPath)}`);
