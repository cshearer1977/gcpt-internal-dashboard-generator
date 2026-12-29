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
assets.summaryTables = read('python/summary_tables.py');
assets.publicDashboard = read('python/public_dashboard.py');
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
// Changes by country: keep the hosted arrow, bar and scatter data in sync.
{
  const start = "elif view=='country_compare':";
  const end = "elif view=='status_rank':";
  const ws = assets.workerSource;
  const a = worker.indexOf(start), b = worker.indexOf(end, a);
  const ha = ws.indexOf(start), hb = ws.indexOf(end, ha);
  if ([a, b, ha, hb].some((i) => i < 0)) throw new Error('Could not find the Changes by country worker block.');
  assets.workerSource = ws.slice(0, ha) + worker.slice(a, b) + ws.slice(hb);
}

// Country rankings supplies exact period totals for treemap tile areas.
{
  const start = "elif view=='status_rank':";
  const end = "elif view=='activity':";
  const ws = assets.workerSource;
  const a = worker.indexOf(start), b = worker.indexOf(end, a);
  const ha = ws.indexOf(start), hb = ws.indexOf(end, ha);
  if ([a, b, ha, hb].some((i) => i < 0)) throw new Error('Could not find the Country rankings worker block.');
  assets.workerSource = ws.slice(0, ha) + worker.slice(a, b) + ws.slice(hb);
}

// Rest of world (figure Options): the release's own aggregates are kept as _agg_base, and every
// query starts from them before adding Global minus the regions shown.
{
  const load = "agg=pd.read_csv(out/'dashboard_aggregates.csv', dtype={'period':str})\n";
  const keep = worker.slice(worker.indexOf(load) + load.length, worker.indexOf('\n', worker.indexOf(load) + load.length) + 1);
  if (!keep.startsWith('_agg_base=agg')) throw new Error('Could not find the _agg_base line in worker.mjs.');
  let ws = assets.workerSource;
  const at = ws.indexOf(load);
  if (at < 0) throw new Error('Could not find the hosted aggregates load.');
  const after = at + load.length;
  if (ws.startsWith('_agg_base=agg', after)) ws = ws.slice(0, after) + ws.slice(ws.indexOf('\n', after) + 1);
  ws = ws.slice(0, after) + keep + ws.slice(after);
  const start = "result={'cards':[],'chart':[],'columns':[],'rows':[]}\n", end = "if view=='overview':";
  const a = worker.indexOf(start), b = worker.indexOf(end, a), ha = ws.indexOf(start), hb = ws.indexOf(end, ha);
  if ([a, b, ha, hb].some((i) => i < 0)) throw new Error('Could not find the query prologue (Rest of world).');
  assets.workerSource = ws.slice(0, ha) + worker.slice(a, b) + ws.slice(hb);
}

// Additions & retirements and Planned retirements: the hosted worker runs the same block as worker.mjs
// (the Show checks choose the measures and cards).
{
  const start = "elif view in ['additions_retirements','planned_retirements']:", end = "elif view=='country_compare':";
  const ws = assets.workerSource;
  const a = worker.indexOf(start), b = worker.indexOf(end, a), ha = ws.indexOf(start), hb = ws.indexOf(end, ha);
  if ([a, b, ha, hb].some((i) => i < 0)) throw new Error('Could not find the Additions & retirements worker block.');
  assets.workerSource = ws.slice(0, ha) + worker.slice(a, b) + ws.slice(hb);
}

// Plant age profile: the hosted worker runs the same block as worker.mjs (technology or retirement plan).
{
  const as = worker.indexOf("elif view=='age':"), ae = worker.indexOf("elif view in ['status_all','changes_all']:", as);
  const ws = assets.workerSource, hs = ws.indexOf("elif view=='age':"), he = ws.indexOf("elif view in ['status_all','changes_all']:", hs);
  if ([as, ae, hs, he].some((i) => i < 0)) throw new Error('Could not find the plant age block.');
  assets.workerSource = ws.slice(0, hs) + worker.slice(as, ae) + ws.slice(he);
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
// Status-history QA now runs when the release is created, so the dashboard build no longer returns it.
assets.workerSource = assets.workerSource.replaceAll(",\n'status_history_qa':summary.get('status_history_qa',[])})", '})');
// Closure commitments needs these unit-level fields in the compact published release. Older
// releases did not retain them, so the viewer schema must advance with this addition.
const releaseColumnAnchor = "                  'Combustion technology', 'Capacity (MW)', 'Permit Parsed',\n                  'Country/Area',";
const releaseColumns = "                  'Combustion technology', 'Capacity (MW)', 'Permit Parsed',\n                  'Planned retirement', 'Coal phaseout commitment', 'Net-zero commitment',\n                  'Country/Area',";
if (!assets.workerSource.includes("'Coal phaseout commitment', 'Net-zero commitment',")) {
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
// Capacity factor & emissions page: the hosted worker runs the same view block as worker.mjs, gets
// step 1's Ember data in its dashboard build, and keeps the page's table in published releases
// (optional, so releases published before it still open).
{
  // Capacity factor & emissions and Country profile run the same view blocks as worker.mjs.
  let ws = assets.workerSource;
  for (const [startMarker, endMarker, before] of [["elif view=='utilisation':", '    # END UTILISATION VIEW\n', "elif view=='commitments':"], ["elif view=='profile':", '    # END PROFILE VIEW\n', "elif view=='commitments':"],
    ["elif view=='planned_retirements' and q.get('retire_show') in ('remaining','remaining_share'):", '    # END REMAINING VIEW\n', "elif view in ['additions_retirements','planned_retirements']:"]]) {
    const us = worker.indexOf(startMarker), ue = worker.indexOf(endMarker, us);
    if (us < 0 || ue < 0) throw new Error(`Could not find the view block ${startMarker}`);
    const code = worker.slice(us, ue + endMarker.length);
    const hs = ws.indexOf(startMarker);
    if (hs >= 0) ws = ws.slice(0, hs) + ws.slice(ws.indexOf(endMarker, hs) + endMarker.length);
    const commitAt = ws.indexOf(before);
    if (commitAt < 0) throw new Error(`Could not find where the hosted worker adds ${startMarker}`);
    ws = ws.slice(0, commitAt) + code + ws.slice(commitAt);
  }
  const writeBuilder = "FS.writeFile('/work/python/build_gcpt_dashboard.py',builder);FS.writeFile('/work/data/status changes key.csv',statusKey);";
  const writeEmber = "if(message.ember)FS.writeFile('/work/ember_coal.json',message.ember);";
  if (!ws.includes(writeBuilder + writeEmber)) {
    if (ws.split(writeBuilder).length !== 2) throw new Error('Could not find the hosted dashboard build inputs.');
    ws = ws.replace(writeBuilder, writeBuilder + writeEmber);
  }
  const argv = "'--output-dir','/work/output','--skip-workbook']\n";
  const argvEmber = "'--output-dir','/work/output','--skip-workbook']+(['--ember','/work/ember_coal.json'] if os.path.exists('/work/ember_coal.json') else [])\n";
  if (!ws.includes(argvEmber)) {
    if (ws.split(argv).length !== 2) throw new Error('Could not find the hosted dashboard build arguments.');
    ws = ws.replace(argv, argvEmber);
  }
  const filesLine = "      [name, pyodide.FS.readFile('/work/output/' + (sourceName[name] || name), {encoding: 'utf8'})]));\n";
  const optionalExport = "    for (const name of optionalReleaseFiles) { try { files[name] = pyodide.FS.readFile('/work/output/' + name, {encoding: 'utf8'}); } catch {} }\n";
  if (!ws.includes(optionalExport)) {
    if (ws.split(filesLine).length !== 2) throw new Error('Could not find the hosted release export.');
    ws = ws.replace(filesLine, filesLine + optionalExport);
  }
  const restoreLine = "    for (const name of releaseFiles) pyodide.FS.writeFile('/work/output/' + name, release.files[name]);\n";
  const optionalRestore = "    for (const name of optionalReleaseFiles) if (typeof release.files[name] === 'string') pyodide.FS.writeFile('/work/output/' + name, release.files[name]);\n";
  if (!ws.includes(optionalRestore)) {
    if (ws.split(restoreLine).length !== 2) throw new Error('Could not find the hosted release restore.');
    ws = ws.replace(restoreLine, restoreLine + optionalRestore);
  }
  const optionalDecl = "\n// Published if present; releases made before these pages open without them.\nconst optionalReleaseFiles = ['capacity_factor_history.csv', 'summary_input.csv'];\n";
  ws = ws.replace("\n// Published if present; releases made before these pages open without them.\nconst optionalReleaseFiles = ['capacity_factor_history.csv'];\n", optionalDecl);
  ws = ws.replace("\n// Published if present; releases made before these pages open without them.\nconst optionalReleaseFiles = ['capacity_factor_history.csv', 'profile_plants.csv'];\n", optionalDecl);
  if (!ws.includes(optionalDecl)) {
    const at = ws.indexOf('\nasync function exportRelease()');
    if (at < 0) throw new Error('Could not find the hosted release export.');
    ws = ws.slice(0, at) + optionalDecl + ws.slice(at);
  }
  // The country-profile unit chart needs these public GCPT fields in the compact published release.
  // Existing releases do not have them; worker.mjs falls back to the aggregate age chart for those.
  const ageFields = "                  'Planned retirement', 'Coal phaseout commitment', 'Net-zero commitment',\n                  'Country/Area', 'Region', 'Subregion',\n";
  const ageFieldsWithUnits = "                  'Planned retirement', 'Coal phaseout commitment', 'Net-zero commitment',\n                  'Plant name', 'Unit name', 'Start year',\n                  'Country/Area', 'Region', 'Subregion',\n";
  if (!ws.includes(ageFieldsWithUnits)) {
    if (ws.split(ageFields).length !== 2) throw new Error('Could not find the hosted age release fields.');
    ws = ws.replace(ageFields, ageFieldsWithUnits);
  }
  // Units page: the published release keeps each unit's names, place, wiki link, retired year and
  // status each half-year (plus its real unit ID), the status-change key and when it was built.
  const unitAnchor = "age_data.to_csv(out/'release_age.csv', index=False)";
  const unitExtra = "unit_extra=[c for c in ['Subnational unit (province, state)','Wiki URL','Retired year','Captive']+[p for p in summary['historical_periods']+[summary['latest_period']] if p in units.columns] if c in units.columns]\nage_data=pd.concat([age_data,units[unit_extra]],axis=1)\nage_data['Unit ID']=units['GEM unit/phase ID'].astype(str).values\n";
  if (!ws.includes('unit_extra=')) {
    if (ws.split(unitAnchor).length !== 2) throw new Error('Could not find the hosted release unit export.');
    ws = ws.replace(unitAnchor, unitExtra + unitAnchor);
  }
  const summaryAnchor = "release_summary['viewer_schema'] = 3";
  const summaryExtra = "for _k in ['generated_at_utc','gcpt_source','history_source']:\n    release_summary[_k]=summary.get(_k)\n_kp=Path('/work/data/status changes key.csv')\nif _kp.exists():\n    _kd=pd.read_csv(_kp);release_summary['status_key']=dict(zip(_kd.iloc[:,0].astype(str),_kd.iloc[:,1].astype(str)))\n";
  if (!ws.includes("release_summary['status_key']")) {
    if (ws.split(summaryAnchor).length !== 2) throw new Error('Could not find the hosted release summary.');
    ws = ws.replace(summaryAnchor, summaryExtra + summaryAnchor);
  }
  // Step 3, Summary tables: the hosted build writes summary_tables.py next to the builder, and the
  // query block runs as in worker.mjs.
  const emberWrite = "if(message.ember)FS.writeFile('/work/ember_coal.json',message.ember);";
  const summaryWrite = "if(message.sources.summaryTables)FS.writeFile('/work/python/summary_tables.py',message.sources.summaryTables);if(message.sources.publicDashboard)FS.writeFile('/work/python/public_dashboard.py',message.sources.publicDashboard);";
  ws = ws.split(summaryWrite).join('');
  ws = ws.split("if(message.sources.summaryTables)FS.writeFile('/work/python/summary_tables.py',message.sources.summaryTables);").join('');
  ws = ws.split("if(message.sources.publicDashboard)FS.writeFile('/work/python/public_dashboard.py',message.sources.publicDashboard);").join('');
  if (ws.split(emberWrite).length !== 2) throw new Error('Could not find the hosted builder write.');
  ws = ws.replace(emberWrite, emberWrite + summaryWrite);
  {
    const ss = worker.indexOf("elif view=='summary':"), se = worker.indexOf('    # END SUMMARY VIEW\n', ss) + '    # END SUMMARY VIEW\n'.length;
    if (ss < 0 || se < ss) throw new Error('Could not find the summary block.');
    const hs = ws.indexOf("elif view=='summary':");
    if (hs >= 0) { const he = ws.indexOf('    # END SUMMARY VIEW\n', hs) + '    # END SUMMARY VIEW\n'.length; ws = ws.slice(0, hs) + worker.slice(ss, se) + ws.slice(he); }
    else { const at = ws.indexOf("elif view=='units':"); if (at < 0) throw new Error('Could not place the hosted summary block.'); ws = ws.slice(0, at) + worker.slice(ss, se) + ws.slice(at); }
  }
  // Step 4, Public dashboard: the query block runs as in worker.mjs.
  {
    const ps = worker.indexOf("elif view=='public':"), pe = worker.indexOf('    # END PUBLIC VIEW\n', ps) + '    # END PUBLIC VIEW\n'.length;
    if (ps < 0 || pe < ps) throw new Error('Could not find the public dashboard block.');
    const hs = ws.indexOf("elif view=='public':");
    if (hs >= 0) { const he = ws.indexOf('    # END PUBLIC VIEW\n', hs) + '    # END PUBLIC VIEW\n'.length; ws = ws.slice(0, hs) + worker.slice(ps, pe) + ws.slice(he); }
    else { const at = ws.indexOf("elif view=='units':"); if (at < 0) throw new Error('Could not place the hosted public dashboard block.'); ws = ws.slice(0, at) + worker.slice(ps, pe) + ws.slice(at); }
  }
  // A shared link opens the published release without the build files: it gets the summary module too.
  const restoreSig = 'async function restoreRelease({data, period}) {';
  const restoreSigNew = 'async function restoreRelease({data, period, summaryTables, publicDashboard}) {';
  if (ws.includes(restoreSig)) ws = ws.replace(restoreSig, restoreSigNew);
  ws = ws.replace('async function restoreRelease({data, period, summaryTables}) {', restoreSigNew);
  if (!ws.includes(restoreSigNew)) throw new Error('Could not find the hosted release restore.');
  const restoreWrite = "    if (summaryTables) { try { pyodide.FS.mkdir('/work/python'); } catch {} pyodide.FS.writeFile('/work/python/summary_tables.py', summaryTables); }\n    if (publicDashboard) { try { pyodide.FS.mkdir('/work/python'); } catch {} pyodide.FS.writeFile('/work/python/public_dashboard.py', publicDashboard); }\n";
  if (!ws.includes(restoreWrite)) ws = ws.split("    if (summaryTables) { try { pyodide.FS.mkdir('/work/python'); } catch {} pyodide.FS.writeFile('/work/python/summary_tables.py', summaryTables); }\n").join('');
  const restoreOpen = '    await openDashboard();\n  } catch (error) {\n    self.postMessage({type:\'error\', message:cleanError(error)});\n  }\n}\n\nfunction cleanError';
  if (!ws.includes(restoreWrite)) {
    if (ws.split(restoreOpen).length !== 2) throw new Error('Could not find where the hosted restore opens the dashboard.');
    ws = ws.replace(restoreOpen, restoreWrite + restoreOpen);
  }
  // The Excel download needs openpyxl, which a shared link's engine doesn't load until asked.
  const queryStart = 'async function query(message){\n  try{';
  ws = ws.split("if(message.params&&message.params.sum_xlsx){await pyodide.loadPackage('micropip');await pyodide.runPythonAsync(\"import micropip; await micropip.install(['openpyxl==3.1.5', 'et-xmlfile==2.0.0'], deps=False)\");}").join('');
  const xlsxInstall = "if(message.params&&(message.params.sum_xlsx||message.params.pub_zip||message.params.pub_files)){await pyodide.loadPackage('micropip');await pyodide.runPythonAsync(\"import micropip; await micropip.install(['openpyxl==3.1.5', 'et-xmlfile==2.0.0'], deps=False)\");}";
  if (!ws.includes(xlsxInstall)) {
    if (ws.split(queryStart).length !== 2) throw new Error('Could not find the hosted query.');
    ws = ws.replace(queryStart, queryStart + xlsxInstall);
  }
  // Summary tables from a shared link: the published release keeps the GCPT columns the tables use.
  const summaryInput = "_gp=globals().get('gcpt_path')\nimport os as _os\nif _gp and _os.path.exists(str(_gp)) and _os.path.exists('/work/python/summary_tables.py'):\n    import sys as _sys\n    if '/work/python' not in _sys.path:_sys.path.insert(0,'/work/python')\n    from build_gcpt_dashboard import read_units_workbook as _ruw\n    from summary_tables import SUMMARY_INPUT_COLUMNS as _sic\n    _sg=_ruw(_gp);_sg[[c for c in _sic if c in _sg.columns]].to_csv(out/'summary_input.csv',index=False)\n";
  if (!ws.includes("to_csv(out/'summary_input.csv',index=False)")) {
    if (ws.split(unitAnchor).length !== 2) throw new Error('Could not find the hosted release unit export.');
    ws = ws.replace(unitAnchor, summaryInput + unitAnchor);
  }
  // Overview ("What's in this release") runs in the hosted worker as in worker.mjs.
  {
    const os_ = worker.indexOf("if view=='overview':\n"), oe = worker.indexOf("elif view=='half_totals':", os_);
    const hs = ws.indexOf("if view=='overview':\n"), he = ws.indexOf("elif view=='half_totals':", hs);
    if ([os_, oe, hs, he].some((i) => i < 0)) throw new Error('Could not find the overview block.');
    ws = ws.slice(0, hs) + worker.slice(os_, oe) + ws.slice(he);
  }
  // The Units view block runs in the hosted worker as in worker.mjs.
  {
    const us = worker.indexOf("elif view=='units':"), ue = worker.indexOf('    # END UNITS VIEW\n', us) + '    # END UNITS VIEW\n'.length;
    if (us < 0 || ue < us) throw new Error('Could not find the units block.');
    const hs = ws.indexOf("elif view=='units':");
    if (hs >= 0) { const he = ws.indexOf('    # END UNITS VIEW\n', hs) + '    # END UNITS VIEW\n'.length; ws = ws.slice(0, hs) + worker.slice(us, ue) + ws.slice(he); }
    else { const at = ws.indexOf("elif view=='age':"); if (at < 0) throw new Error('Could not place the hosted units block.'); ws = ws.slice(0, at) + worker.slice(us, ue) + ws.slice(at); }
  }
  assets.workerSource = ws;
}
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
html = html.replace(/Release 2026\.12\.[\d.]+/g, 'Release 2026.12.29.11');

// The hosted copy's own app code and worker use the renamed combined statuses too.
html = html.replaceAll('All proposed', 'Pre-construction').replaceAll('All development', 'Active pipeline');
for (const [from, to] of [['New + Revived Proposed', 'Proposed (new or revived)'], ['Revived proposed', 'Re-proposed'], ['Proposal regressed', 'Proposal moved back'], ['Newly operating', 'Started operating'], ['Revived operation', 'Resumed operating']]) html = html.replaceAll(from, to);
fs.writeFileSync(outputPath, html);
console.log(`Updated ${path.relative(root, outputPath)}`);
