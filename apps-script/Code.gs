function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('GCPT internal dashboard generator')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Figure links point at this web app's own address.
function getAppUrl() {
  return ScriptApp.getService().getUrl();
}

// Only the deployer accesses Drive. Viewers can read the current release through
// this domain-only app, and publishers must have a verified, allowlisted email.
const RELEASE_LIMIT = 8 * 1024 * 1024; // Compressed bytes.

function canPublish_(properties) {
  const email = Session.getActiveUser().getEmail().trim().toLowerCase();
  const allowed = (properties.getProperty('GCPT_PUBLISHERS') || '')
    .split(',').map(value => value.trim().toLowerCase());
  return Boolean(email && allowed.includes(email));
}

// Releases: every publish is a file in the release folder ("GCPT H2 2026 <time>.json.gz"); nothing is
// overwritten. Each file's Drive appProperties record its period, who published it and its status:
// "official" (the PM's chosen version for a period, one at a time), "replaced" (an official version
// superseded by a corrected one) or none (a draft). Colleagues see the official versions and the most
// recent publish; publishers see everything. The dashboard opens the latest official version.
const RELEASE_FILE = /^GCPT (H[12] \d{4}) (.+)\.json\.gz$/;

function releaseLabel_(period) {
  const m = /^H([12]) (\d{4})$/.exec(String(period));
  return m ? (m[1] === '1' ? 'July ' + m[2] : 'January ' + (Number(m[2]) + 1)) : String(period);
}
function periodOrder_(period) {
  const m = /^H([12]) (\d{4})$/.exec(String(period));
  return m ? Number(m[2]) * 2 + Number(m[1]) : 0;
}
function userEmail_() { return Session.getActiveUser().getEmail().trim().toLowerCase(); }

// Release names carry the publish time with ':' replaced by '-' (2026-12-16T10-20-30.123Z).
function fileTime_(text) {
  const m = /^(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d(?:\.\d+)?Z)$/.exec(text);
  return m ? m[1] + ':' + m[2] + ':' + m[3] : '';
}

function releaseRegister_(properties) {
  const folder = properties.getProperty('GCPT_RELEASE_FOLDER_ID');
  if (!folder) return {folder: null, all: [], latest: null, official: []};
  const all = [];
  let pageToken;
  do {
    const page = Drive.Files.list({
      q: "'" + folder + "' in parents and trashed = false", pageSize: 200, pageToken,
      fields: 'nextPageToken, files(id, name, createdTime, appProperties)',
      supportsAllDrives: true, includeItemsFromAllDrives: true,
    });
    (page.files || []).forEach(f => {
      const m = RELEASE_FILE.exec(f.name || '');
      if (!m) return;
      const a = f.appProperties || {};
      all.push({
        id: f.id, period: a.period || m[1], publishedAt: a.publishedAt || fileTime_(m[2]) || f.createdTime, publishedBy: a.publishedBy || '',
        status: a.status || '', officialAt: a.officialAt || '', officialBy: a.officialBy || '',
        replacedAt: a.replacedAt || '', replacedBy: a.replacedBy || '', schema: a.schema || '',
        gcptName: a.gcptName || '', qaFileId: a.qaFileId || '',
        summaryWrittenAt: a.summaryWrittenAt || '', summaryBackupId: a.summaryBackupId || '',
        publicPr: a.publicPr || '', publicDownloadsAt: a.publicDownloadsAt || '',
      });
    });
    pageToken = page.nextPageToken;
  } while (pageToken);
  all.sort((x, y) => String(y.publishedAt).localeCompare(String(x.publishedAt)));
  const pointer = JSON.parse(properties.getProperty('GCPT_LATEST_RELEASE') || 'null');
  const latest = all.find(r => pointer && r.id === pointer.id) || all[0] || null;
  const official = all.filter(r => r.status === 'official')
    .sort((x, y) => periodOrder_(y.period) - periodOrder_(x.period) || String(y.officialAt).localeCompare(String(x.officialAt)));
  return {folder, all, latest, official};
}

function visibleRelease_(register, release, publisher) {
  return publisher || release.status === 'official' || Boolean(register.latest && release.id === register.latest.id);
}

function describeRelease_(register, r, publisher) {
  const out = {
    id: r.id, period: r.period, label: releaseLabel_(r.period), publishedAt: r.publishedAt, status: r.status,
    officialAt: r.officialAt, latest: Boolean(register.latest && r.id === register.latest.id),
    legacy: Boolean(r.schema && r.schema !== '3'), gcptName: r.gcptName, hasQa: Boolean(r.qaFileId), summaryWrittenAt: r.summaryWrittenAt,
    publicPr: r.publicPr, publicDownloadsAt: r.publicDownloadsAt,
  };
  if (publisher) {
    Object.assign(out, {publishedBy: r.publishedBy, officialBy: r.officialBy, replacedAt: r.replacedAt, replacedBy: r.replacedBy,
      summaryBackupUrl: r.summaryBackupId ? 'https://docs.google.com/spreadsheets/d/' + r.summaryBackupId + '/edit' : ''});
  }
  return out;
}

function releaseListing_(register, publisher) {
  const current = register.official[0] || register.latest;
  return {
    defaultId: current ? current.id : null, latestId: register.latest ? register.latest.id : null,
    releases: register.all.filter(r => visibleRelease_(register, r, publisher)).map(r => describeRelease_(register, r, publisher)),
  };
}

function getReleaseList() {
  const properties = PropertiesService.getScriptProperties();
  const publisher = canPublish_(properties);
  return Object.assign({canPublish: publisher}, releaseListing_(releaseRegister_(properties), publisher));
}

function downloadDriveFile_(id) {
  // Use Drive's media download endpoint, including for files in shared drives.
  const response = UrlFetchApp.fetch(
    'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media&supportsAllDrives=true', {
      headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()},
      followRedirects: false, muteHttpExceptions: true,
    });
  if (response.getResponseCode() !== 200) throw new Error('The saved file could not be opened. Contact the project manager.');
  return response.getContent();
}

// The dashboard to open: the release asked for (a link or the Release menu), or by default the
// latest official release (the most recent publish while nothing is official yet).
function getDashboardState(releaseId) {
  const properties = PropertiesService.getScriptProperties();
  const publisher = Boolean(properties.getProperty('GCPT_RELEASE_FOLDER_ID') && canPublish_(properties));
  const register = releaseRegister_(properties);
  if (!register.folder) return {canPublish: publisher, release: null, releases: [], defaultId: null, latestId: null};
  const listing = releaseListing_(register, publisher);
  let r = releaseId ? register.all.find(x => x.id === releaseId) : (register.official[0] || register.latest);
  if (releaseId && (!r || !visibleRelease_(register, r, publisher))) {
    throw new Error('This release is not available. Open the current release from the Release menu.');
  }
  if (!r) return Object.assign({canPublish: publisher, release: null}, listing);
  const bytes = downloadDriveFile_(r.id);
  if (bytes.length > RELEASE_LIMIT) throw new Error('The saved dashboard exceeds the release size limit.');
  return Object.assign({canPublish: publisher,
    release: Object.assign(describeRelease_(register, r, publisher), {data: Utilities.base64Encode(bytes)})}, listing);
}

function setReleaseProperties_(id, props) {
  // Drive treats appProperties as one map. Merge explicitly so recording a summary write or
  // changing Official status cannot erase the release period, publisher, schema or QA link.
  const file = Drive.Files.get(id, {fields: 'appProperties', supportsAllDrives: true});
  const merged = Object.assign({}, file.appProperties || {});
  Object.keys(props || {}).forEach(key => {
    // Drive merges appProperties per key and clears a key only when it is sent as null.
    if (props[key] === null || props[key] === undefined || props[key] === '') merged[key] = null;
    else merged[key] = String(props[key]);
  });
  Drive.Files.update({appProperties: merged}, id, null, {supportsAllDrives: true});
}

// Mark a release Official for its period. An Official release already set for that period becomes
// "replaced" (kept, and listed for publishers only).
function markReleaseOfficial(id) {
  const properties = PropertiesService.getScriptProperties();
  if (!canPublish_(properties)) throw new Error('Only dashboard publishers can mark a release Official.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const register = releaseRegister_(properties);
    const r = register.all.find(x => x.id === id);
    if (!r) throw new Error('This release was not found in the release folder.');
    const now = new Date().toISOString(), who = userEmail_();
    register.all.filter(x => x.status === 'official' && x.period === r.period && x.id !== id)
      .forEach(x => setReleaseProperties_(x.id, {status: 'replaced', replacedAt: now, replacedBy: who}));
    setReleaseProperties_(id, {status: 'official', officialAt: now, officialBy: who, period: r.period, replacedAt: null, replacedBy: null});
  } finally {
    lock.releaseLock();
  }
  return getReleaseList();
}

function unmarkReleaseOfficial(id) {
  const properties = PropertiesService.getScriptProperties();
  if (!canPublish_(properties)) throw new Error('Only dashboard publishers can change Official releases.');
  const register = releaseRegister_(properties);
  if (!register.all.some(x => x.id === id)) throw new Error('This release was not found in the release folder.');
  setReleaseProperties_(id, {status: null, officialAt: null, officialBy: null});
  return getReleaseList();
}

// The step-1 QA findings published with a release (a CSV beside it in the release folder).
function getReleaseQa(id) {
  const properties = PropertiesService.getScriptProperties();
  const publisher = canPublish_(properties);
  if (!publisher) throw new Error('Only dashboard publishers can download the release QA findings.');
  const register = releaseRegister_(properties);
  const r = register.all.find(x => x.id === id);
  if (!r || !visibleRelease_(register, r, publisher) || !r.qaFileId) throw new Error('No QA findings were published with this release.');
  return Utilities.newBlob(downloadDriveFile_(r.qaFileId)).getDataAsString('UTF-8');
}

// Record that the summary tables were written to Google Sheets from this release (and where the
// backup of the previous tables is).
function recordSummaryWrite(id, backupId) {
  const properties = PropertiesService.getScriptProperties();
  if (!canPublish_(properties)) throw new Error('Only dashboard publishers can record summary writes.');
  if (!releaseRegister_(properties).all.some(x => x.id === id)) return false;
  setReleaseProperties_(id, {summaryWrittenAt: new Date().toISOString(),
    summaryBackupId: /^[A-Za-z0-9_-]{20,}$/.test(String(backupId || '')) ? String(backupId) : null});
  return true;
}

// Protected inputs for the project manager's GCPT build. The Ember key and the
// commitments workbook never enter the repository; only the required response
// rows are returned to an authorized publisher's browser.
function getGcptReferenceData() {
  const properties = PropertiesService.getScriptProperties();
  if (!canPublish_(properties)) throw new Error('You are not authorized to build GCPT releases.');
  const apiKey = properties.getProperty('EMBER_API_KEY');
  if (!apiKey) throw new Error('EMBER_API_KEY has not been configured in Script Properties.');
  const query = [
    'api_key=' + encodeURIComponent(apiKey),
    'is_aggregate_entity=false',
    'is_aggregate_series=false',
    'start_date=2000',
  ].join('&');
  const response = UrlFetchApp.fetch(
    'https://api.ember-energy.org/v1/electricity-generation/yearly?' + query,
    {muteHttpExceptions: true}
  );
  if (response.getResponseCode() !== 200) {
    throw new Error('Ember data could not be retrieved (HTTP ' + response.getResponseCode() + ').');
  }
  // Generation keeps every fuel: the build matches GCPT countries to ISO codes through Ember's full
  // country list, and some countries (e.g. El Salvador) have no coal series. Emissions are only
  // needed for coal, a cross-check on the Capacity factor & emissions page; the build carries on
  // without them if Ember cannot supply them.
  const coalOnly = text => {
    const payload = JSON.parse(text);
    const rows = Array.isArray(payload) ? payload : (payload.data || []);
    return JSON.stringify({data: rows.filter(row => String(row.series).toLowerCase() === 'coal')});
  };
  let emissions = '';
  try {
    const emissionsResponse = UrlFetchApp.fetch(
      'https://api.ember-energy.org/v1/power-sector-emissions/yearly?' + query,
      {muteHttpExceptions: true}
    );
    if (emissionsResponse.getResponseCode() === 200) emissions = coalOnly(emissionsResponse.getContentText());
  } catch (error) {
    emissions = '';
  }

  // Monthly coal generation from two years back, for the provisional current year on the Capacity
  // factor & emissions page (the year after Ember's latest annual figure). Optional: the build
  // carries on without it.
  let monthly = '';
  try {
    const from = (new Date().getFullYear() - 2) + '-01';
    const monthlyResponse = UrlFetchApp.fetch(
      'https://api.ember-energy.org/v1/electricity-generation/monthly?' + [
        'api_key=' + encodeURIComponent(apiKey), 'is_aggregate_entity=false', 'series=Coal', 'start_date=' + from,
      ].join('&'),
      {muteHttpExceptions: true}
    );
    if (monthlyResponse.getResponseCode() === 200) monthly = coalOnly(monthlyResponse.getContentText());
  } catch (error) {
    monthly = '';
  }

  const sheetId = properties.getProperty('GCPT_COMMITMENTS_SHEET_ID') ||
    '1CbQtzso2UWqSzij_aOYrZUTLW_fRls8f8VRvq7cl9qI';
  const tabName = properties.getProperty('GCPT_COMMITMENTS_TAB') || 'combined';
  const sheet = SpreadsheetApp.openById(sheetId).getSheetByName(tabName);
  if (!sheet) throw new Error('The commitments tab "' + tabName + '" was not found.');
  const values = sheet.getDataRange().getDisplayValues();
  if (!values.length) throw new Error('The commitments table is empty.');
  const wanted = ['Country/Area', 'Coal phaseout year', 'Net zero year'];
  const indexes = wanted.map(name => values[0].indexOf(name));
  if (indexes.some(index => index < 0)) throw new Error('The commitments table is missing a required column.');
  const csv = [wanted].concat(values.slice(1).map(row => indexes.map(index => row[index])))
    .map(row => row.map(value => '"' + String(value).replace(/"/g, '""') + '"').join(','))
    .join('\n');
  return {ember: response.getContentText(), emissions, monthly, commitments: csv};
}

function publishDashboard(period, data, extras) {
  const properties = PropertiesService.getScriptProperties();
  if (!canPublish_(properties)) throw new Error('You are not authorized to publish dashboard releases.');
  const folder = properties.getProperty('GCPT_RELEASE_FOLDER_ID');
  if (!folder) throw new Error('The release folder has not been configured.');
  if (typeof period !== 'string' || !/^H[12] \d{4}$/.test(period) ||
      typeof data !== 'string' || !data.length || data.length > Math.ceil(RELEASE_LIMIT / 3) * 4 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
    throw new Error('Invalid release or compressed release larger than 8 MiB.');
  }
  const bytes = Utilities.base64Decode(data);
  if (bytes.length > RELEASE_LIMIT || (bytes[0] & 255) !== 31 ||
      (bytes[1] & 255) !== 139 || (bytes[2] & 255) !== 8) {
    throw new Error('Invalid compressed release or release larger than 8 MiB.');
  }

  const blob = Utilities.newBlob(bytes, 'application/gzip');
  let summary;
  try {
    const release = JSON.parse(Utilities.ungzip(blob).getDataAsString('UTF-8'));
    const expected = ['activity_by_year_data.csv', 'commitments.csv', 'dashboard_aggregates.csv',
      'run_summary.json', 'status_rank_data.csv', 'units_dashboard.csv'];
    // Pages added later publish their tables when present; older releases simply lack them.
    const optional = ['capacity_factor_history.csv', 'summary_input.csv'];
    const names = Object.keys(release.files || {});
    if (release.version !== 1 || !expected.every(name => typeof release.files[name] === 'string') ||
        names.some(name => !expected.includes(name) && !optional.includes(name)) ||
        optional.some(name => name in release.files && typeof release.files[name] !== 'string')) throw new Error();
    summary = JSON.parse(release.files['run_summary.json']);
  } catch (_) {
    throw new Error('This file is not a supported dashboard release.');
  }
  if (summary.latest_period !== period || summary.publish_ready !== true ||
      !Array.isArray(summary.qa) || !summary.qa.length || summary.qa.some(check => check.status === 'FAIL')) {
    throw new Error('Only a matching dashboard that passed QA can be published.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const publishedAt = new Date().toISOString();
    const name = 'GCPT ' + period + ' ' + publishedAt.replace(/:/g, '-') + '.json.gz';
    blob.setName(name);
    // What travels with the release: who published it, the GCPT file it was built from and, when
    // step 1 ran in the same session, its QA findings (a CSV beside the release).
    const info = extras && typeof extras === 'object' ? extras : {};
    const gcptName = String(info.gcptName || '').slice(0, 90);
    let qaFileId = '';
    if (typeof info.qaCsv === 'string' && info.qaCsv.length && info.qaCsv.length <= 5 * 1024 * 1024) {
      const qa = Drive.Files.create({name: name.replace('.json.gz', ' step 1 QA.csv'), parents: [folder], mimeType: 'text/csv'},
        Utilities.newBlob(info.qaCsv, 'text/csv'), {supportsAllDrives: true, fields: 'id'});
      qaFileId = qa.id;
    }
    const file = Drive.Files.create({name, parents: [folder], appProperties: {
      period, publishedAt, publishedBy: userEmail_(), schema: String(summary.viewer_schema || 3), gcptName, qaFileId,
    }}, blob, {
      supportsAllDrives: true, fields: 'id',
    });
    // Keep the previous release active until the new upload succeeds.
    properties.setProperty('GCPT_LATEST_RELEASE', JSON.stringify({
      id: file.id, folder, period, publishedAt,
    }));
    return {id: file.id, period, label: releaseLabel_(period), publishedAt, status: '', latest: true, legacy: false, gcptName, hasQa: Boolean(qaFileId)};
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------------------------------
// Step 3, Summary tables: write GEM's published summary tables to their Google Sheets, as the
// summary notebook's update_sheet_strict did (rows 1–7 kept, the release date in row 4 updated,
// the table written from row 8 with the same formatting). Publishers only. Each tab is first
// copied to a backup spreadsheet in the release folder, so a bad write can be undone.
// ---------------------------------------------------------------------------------------------

const SUMMARY_HEADER_ROW = 8;
const SUMMARY_FONT = 'Plus Jakarta Sans';
const SUMMARY_TEAL = '#004a63', SUMMARY_OFF_WHITE = '#f2f2eb', SUMMARY_GREY = '#d9d9d9', SUMMARY_ORANGE = '#fe4f2d';
const SUMMARY_DOWNLOAD_URL = 'https://globalenergymonitor.org/projects/global-coal-plant-tracker#download';

// The client supplies table contents for review and writing, so the server must independently
// constrain the destination. An authorized publisher can write only to the summary workbooks and
// named tabs used by the reviewed notebook—not to an arbitrary Sheet URL altered in the browser.
const SUMMARY_FIRST_TAB_IDS = [
  '1j35F0WrRJ9dbIJhtRkm8fvPw0Vsf-JV6G95u7gT-DDw', '1t3gO35bzcVI8ekq9318jBUq6nd7UADcut4gY3vjHZMM',
  '1j_ZgGsk_YyGzZkMicLn0bi79E7WgPiKe2FDR9C3uzLc', '1E82_2I7n4__oFzDTWVuZwPstfr1tk4jn1kFw4E_gf5w',
  '17IB278ckQIRpA8pLfH4872Vu5hASo4dH_oqPvwvB6bM', '1_6AkrRZOn3ZXhSV9O6tZnX-m7aJsfG9HiQ_iEqBkbW8',
  '1syW5vTgJhSpAh_z-QvlMf33oViVEk1cjJqOAHO5iYSs', '1kZ1SLNx-JvouHP-0AHF0yo5TIqCJ2g18pQYuaw30uiw',
  '1-l7AsYk7-FR7Z9Alq2-WOJltXdJWYKzJizn3LEJREzA', '1a4biyQQ92xn1R0ptwXtmp3GKQtm6HnBr7P2vXptXA9k',
  '1TUUR_91yQJ8uTa6oxFwckGvSnzykSEjk6QFQRTexMxQ', '15FAZLez9EJks4_d_n6K3Iqm2dm_F6DL5Eqwe-kOzBVk',
  '1YxLHNNlyg0NFv5aU5nSuJdwld3NojhC4Rcc57vqaIHc', '1MGf1ROZ5r63vLKQD0aU6LxCMGnURrDKYppgczSAW-g8',
  '103njsY6TQDApPih1M2pkwh5E-3esPyOzm7wc7OPZqVw', '1GQqVqcnuo3EHTIllxOIgbY8JbBxTwFa6T8wqeIOkG_Y',
  '1hbnTKLn1NJxVFsbyfvpzkbYKwvbxY-EbLvc-b5N0kiM', '1qT0geRtYXtPHDVkRm-YKjYhAj9WDJy-TKHQ7N1gKXYI',
  '1sHBsK_Ez7C9XA4HKRQSvopO4IvGSLz65jxdG0GQXeVk', '1v0eRGKhmdN7hYoYhrw2tRC3UNFlvbsjbj4ndgTGw5JY',
  '1fw5n00tZXaWeXGMpAHfHnV2_7GofSztHJJ5ipM-n7Ac', '1dE14JCFfaL-s5dnKUmyhpRvTMEsRcpagtga4iMLVKlg',
  '1hWRTcpbUMtvrz_MD_dl-wfYO7_yaM3BLAI6Z0NjUVvs', '1KrT-znsDR1jrVPoJrQbCP0EHtK7JARYIqLyRsehBwWg',
  '1yESp-dY3hHJpgZ5HS-9V8x70eiY0oDqLFJYup0AwkbY', '1hHUttK9ijx7lzLJHlRpLg9Vb4PypHTNwXhzRCn2AWos',
  '13ugjWhOOnGgOV6zpiPqazFdGjs0IRIaJcmeFaAFJfuA'
];
const SUMMARY_NAMED_TABS = {
  '1xnFBS4W6MRF0qmTnn3SyacvTaYlkUKIXTJdGhX0lZpo': [
    'Captive Coal-fired Power Capacity - Global', 'Captive Coal-fired Power Capacity - China',
    'Captive Coal-fired Power Capacity - India', 'Captive Coal-fired Power Capacity - Indonesia'
  ],
  '1d0NyUPGzXMqxR7OczQXcaHzen381AbMjQ3YEDmCAgj0': [
    'Coal Power Capacity by Combustion Tech - Global', 'Coal Power Capacity by Combustion Tech - China',
    'Coal Power Capacity by Combustion Tech - India', 'Outside China'
  ]
};

function requirePublisher_() {
  const properties = PropertiesService.getScriptProperties();
  if (!canPublish_(properties)) throw new Error('Only dashboard publishers can write the summary tables.');
  return properties;
}

function createSummaryBackup(release) {
  const properties = requirePublisher_();
  const folder = properties.getProperty('GCPT_RELEASE_FOLDER_ID');
  const name = 'GCPT summary tables backup – ' + String(release).slice(0, 40) + ' – ' + new Date().toISOString().replace(/:/g, '-');
  const backup = SpreadsheetApp.create(name);
  if (folder) {
    // Keep the backup with the releases; if the move fails it simply stays in My Drive.
    try { Drive.Files.update({}, backup.getId(), null, {addParents: folder, removeParents: 'root', supportsAllDrives: true}); } catch (_) {}
  }
  return {id: backup.getId(), url: backup.getUrl()};
}

function writeSummaryTable(spec) {
  requirePublisher_();
  const match = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)/.exec(String(spec && spec.sheetUrl));
  const headers = spec && spec.headers, rows = spec && spec.rows;
  if (!match || !Array.isArray(headers) || !headers.length || headers.length > 80 ||
      !Array.isArray(rows) || rows.length > 3000 || rows.some(r => !Array.isArray(r) || r.length !== headers.length)) {
    throw new Error('This summary table is not in the expected shape.');
  }
  const release = String(spec.release || '').trim();
  if (!release) throw new Error('The release date is missing.');
  const requestedTab = spec.worksheetName ? String(spec.worksheetName) : '';
  const allowed = requestedTab
    ? (SUMMARY_NAMED_TABS[match[1]] || []).indexOf(requestedTab) >= 0
    : SUMMARY_FIRST_TAB_IDS.indexOf(match[1]) >= 0;
  if (!allowed) throw new Error('This is not an approved GCPT summary-table destination.');
  const ss = SpreadsheetApp.openById(match[1]);
  // As in the notebook: the named tab, or else the spreadsheet's first tab.
  const ws = spec.worksheetName ? ss.getSheetByName(spec.worksheetName) : ss.getSheets()[0];
  if (!ws) throw new Error('Tab “' + spec.worksheetName + '” not found in ' + ss.getName() + '.');

  if (spec.backupId) {
    const copy = ws.copyTo(SpreadsheetApp.openById(spec.backupId));
    copy.setName((ss.getName() + ' · ' + ws.getName()).slice(0, 99));
  }

  const nRows = rows.length, nCols = headers.length, H = SUMMARY_HEADER_ROW, D = H + 1;
  const lastRow = H + nRows;
  if (ws.getMaxRows() < lastRow) ws.insertRowsAfter(ws.getMaxRows(), lastRow - ws.getMaxRows());
  if (ws.getMaxColumns() < nCols) ws.insertColumnsAfter(ws.getMaxColumns(), nCols - ws.getMaxColumns());
  const maxRows = ws.getMaxRows(), maxCols = ws.getMaxColumns();

  // Clear the old header and data only (rows 1–7 stay), freeze the first 8 rows, and merge rows
  // 1–7 across the table's width.
  ws.getRange(H, 1, maxRows - H + 1, maxCols).clearContent();
  ws.setFrozenRows(8);
  ws.getRange(1, 1, 7, maxCols).breakApart();
  for (let r = 1; r <= 7; r++) ws.getRange(r, 1, 1, nCols).merge();

  // Row 4: the release date, with "here" linked to the GCPT download page.
  const current = String(ws.getRange('A4').getValue() || '');
  const date = release.split(',').pop().trim();
  const text = current.indexOf('updated ') >= 0 && current.indexOf('(Download here)') >= 0
    ? current.replace(/(updated ).*?( \(Download here\))/, '$1' + date + '$2')
    : 'This data is based on the Global Coal Plant Tracker, updated ' + date + ' (Download here)';
  const at = text.lastIndexOf('here');
  let rich = SpreadsheetApp.newRichTextValue().setText(text);
  if (at >= 0) rich = rich.setLinkUrl(at, at + 4, SUMMARY_DOWNLOAD_URL)
    .setTextStyle(at, at + 4, SpreadsheetApp.newTextStyle().setUnderline(true).setForegroundColor(SUMMARY_ORANGE).build());
  ws.getRange('A4').setRichTextValue(rich.build());
  ws.getRange(4, 1, 1, nCols).setBackground('#ffffff').setFontFamily(SUMMARY_FONT).setFontSize(12).setFontWeight('normal')
    .setFontColor(SUMMARY_ORANGE).setHorizontalAlignment('center').setVerticalAlignment('bottom').setWrap(true)
    .setBorder(true, true, true, true, null, null, SUMMARY_GREY, SpreadsheetApp.BorderStyle.SOLID);

  // Values as written (RAW): text stays text ('12%', '2000'), numbers stay numbers.
  const raw = v => (typeof v === 'number' ? v : v === null || v === undefined || v === '' ? '' : "'" + String(v));
  ws.getRange(H, 1, 1, nCols).setValues([headers.map(raw)]);
  if (nRows) ws.getRange(D, 1, nRows, nCols).setValues(rows.map(r => r.map(raw)));

  // Formatting, as in update_sheet_strict.
  ws.getRange(H, 1, nRows + 1, nCols).setFontFamily(SUMMARY_FONT).setFontSize(8);
  ws.getRange(H, 1, 1, nCols).setBackground(SUMMARY_TEAL).setFontColor(SUMMARY_OFF_WHITE).setFontWeight('bold')
    .setVerticalAlignment('bottom').setWrap(true).setBorder(true, true, true, true, true, true, '#000000', SpreadsheetApp.BorderStyle.SOLID);
  headers.forEach((label, j) => { if (j > 0 && /^\d{4}$/.test(String(label).trim())) ws.getRange(H, j + 1).setHorizontalAlignment('right'); });
  if (nRows) {
    ws.getRange(D, 1, nRows, 1).setBackground(SUMMARY_OFF_WHITE).setFontFamily(SUMMARY_FONT).setFontSize(8).setFontWeight('normal')
      .setFontColor('#000000').setVerticalAlignment('bottom').setWrap(true)
      .setBorder(true, true, true, true, true, true, SUMMARY_GREY, SpreadsheetApp.BorderStyle.SOLID);
    if (nCols >= 2) {
      ws.getRange(D, 2, maxRows - H, nCols - 1).setBackground('#ffffff').setFontFamily(SUMMARY_FONT).setFontSize(8).setFontWeight('normal')
        .setFontColor('#000000').setNumberFormat('#,##0').setHorizontalAlignment('right')
        .setBorder(true, true, true, true, true, true, SUMMARY_GREY, SpreadsheetApp.BorderStyle.SOLID);
    }
  }
  if (lastRow < maxRows) {
    ws.getRange(lastRow + 1, 1, maxRows - lastRow, 1).setBackground('#ffffff').setFontFamily(SUMMARY_FONT).setFontSize(8)
      .setFontColor('#000000').setVerticalAlignment('bottom').setWrap(true)
      .setBorder(true, true, true, true, true, true, SUMMARY_GREY, SpreadsheetApp.BorderStyle.SOLID);
  }
  rows.forEach((r, i) => {
    if (String(r[0]).trim().toUpperCase() !== 'TOTAL') return;
    const row = D + i;
    ws.getRange(row, 1, 1, nCols).setBackground(SUMMARY_TEAL).setFontColor(SUMMARY_OFF_WHITE).setFontWeight('bold')
      .setFontFamily(SUMMARY_FONT).setFontSize(8).setVerticalAlignment('bottom').setWrap(true);
    ws.getRange(row, 1).setBorder(true, true, true, true, null, null, '#000000', SpreadsheetApp.BorderStyle.SOLID);
    if (nCols >= 2) ws.getRange(row, 2, 1, nCols - 1).setNumberFormat('#,##0').setHorizontalAlignment('right');
  });
  SpreadsheetApp.flush();
  return {spreadsheet: ss.getName(), tab: ws.getName(), rows: nRows};
}

// Step 4, Public dashboard: GEM's public GCPT dashboard lives in GlobalEnergyMonitor/GCPT-dashboard-v2
// (deployed to Heroku from main), and its four Flourish charts link to download files in Drive.
// The page builds the files; these functions read the repo, open a pull request (never pushing to
// main) and replace the download files in place, so their links never change.
// Script Property GITHUB_TOKEN: a fine-grained token for that repo (Contents and Pull requests: write).
const PUBLIC_REPO = 'GlobalEnergyMonitor/GCPT-dashboard-v2';
const PUBLIC_DOWNLOAD_FILES = {
  cumulative: {id: '120w0r0gDgWIR_7c38b0lA11ElyEVYG9k', title: 'Cumulative coal-fired power capacity by year'},
  added_retired_net_change: {id: '1RICjfmZ7GQBaj5NI5S7WRttW5xZquarL', title: 'Coal-fired power capacity additions and retirements by year'},
  status_over_time: {id: '1IMbaMDd28raDLw71UWEGZgA3obYQVAG7', title: 'Coal-fired power capacity by status and year'},
  age_type: {id: '1sJaujnG4X2QnlyOCwBh_qLPZoWh2PCGN', title: 'Operating coal-fired power capacity by age and technology'},
};
const PUBLIC_REPO_PATH = /^public\/assets\/((chart|page|text)-config\.json|data\/gcpt_h[12]_\d{4}_(cumulative|added_retired_net_change|status_over_time|age_type|data_ticker)\.json|data\/gcpt_h[12]_\d{4}_dashboard_data\.xlsx)$/;

function requirePublicPublisher_() {
  const properties = PropertiesService.getScriptProperties();
  if (!canPublish_(properties)) throw new Error('Only dashboard publishers can update the public dashboard.');
  return properties;
}

function github_(method, path, payload, raw) {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  const headers = {Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'};
  if (token) headers.Authorization = 'Bearer ' + token;
  const options = {method, headers, muteHttpExceptions: true};
  if (payload) { options.contentType = 'application/json'; options.payload = JSON.stringify(payload); }
  const response = UrlFetchApp.fetch('https://api.github.com/repos/' + PUBLIC_REPO + path, options);
  const code = response.getResponseCode(), text = response.getContentText();
  if (code >= 300) {
    let message = text;
    try { message = JSON.parse(text).message || text; } catch (_) {}
    if (!token && (code === 401 || code === 403 || code === 404)) message += ' (no GITHUB_TOKEN in Script Properties)';
    throw new Error('GitHub ' + code + ': ' + String(message).slice(0, 300));
  }
  return raw ? text : (text ? JSON.parse(text) : {});
}

// The repo's current config files and the status data the public dashboard shows now.
function getPublicRepoFiles() {
  requirePublicPublisher_();
  const sha = github_('get', '/git/ref/heads/main').object.sha;
  const read = path => github_('get', '/contents/' + path + '?ref=' + sha, null, true);
  const chart = read('public/assets/chart-config.json');
  const live = Object.keys(JSON.parse(chart)).map(k => JSON.parse(chart)[k].dataset)
    .filter(d => /_status_over_time$/.test(d || ''))[0] || '';
  return {
    chart, page: read('public/assets/page-config.json'), text: read('public/assets/text-config.json'),
    live_dataset: live, live_status: live ? read('public/assets/data/' + live + '.json') : '[]',
    sha, source: '(main)',
  };
}

// Commit the files to a new branch and open a pull request against main.
function openPublicPullRequest(period, files, expectedBase) {
  requirePublicPublisher_();
  if (!PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN')) {
    throw new Error('GITHUB_TOKEN is not set in Script Properties. Download the zip and open the pull request by hand.');
  }
  const m = /^H([12]) (\d{4})$/.exec(String(period));
  if (!m || !Array.isArray(files) || !files.length || files.length > 20) throw new Error('Invalid public dashboard files.');
  const slug = 'h' + m[1] + '_' + m[2];
  const expected = [
    'public/assets/chart-config.json', 'public/assets/page-config.json', 'public/assets/text-config.json',
    'public/assets/data/gcpt_' + slug + '_cumulative.json',
    'public/assets/data/gcpt_' + slug + '_added_retired_net_change.json',
    'public/assets/data/gcpt_' + slug + '_status_over_time.json',
    'public/assets/data/gcpt_' + slug + '_age_type.json',
    'public/assets/data/gcpt_' + slug + '_data_ticker.json',
    'public/assets/data/gcpt_' + slug + '_dashboard_data.xlsx',
  ];
  const paths = files.map(f => String(f && f.path || ''));
  if (paths.length !== expected.length || new Set(paths).size !== expected.length || expected.some(path => paths.indexOf(path) < 0)) {
    throw new Error('The release package must contain exactly the three config files, five datasets, and dashboard workbook. Rebuild it and try again.');
  }
  files.forEach(f => {
    if (!f || !PUBLIC_REPO_PATH.test(String(f.path)) || typeof f.data !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(f.data)) {
      throw new Error('Not a public dashboard file: ' + (f && f.path));
    }
    if (/gcpt_h[12]_\d{4}_/.test(f.path) && f.path.indexOf('gcpt_' + slug + '_') < 0) throw new Error('File does not match ' + period + ': ' + f.path);
  });
  const label = m[1] === '1' ? 'July ' + m[2] : 'January ' + (Number(m[2]) + 1);
  const base = github_('get', '/git/ref/heads/main').object.sha;
  if (!expectedBase || String(expectedBase) !== base) {
    throw new Error('The public dashboard repository changed after this preview was loaded. Reload the GitHub files, review the updated comparison, and try again.');
  }
  // One open pull request per release: a second click (or a second PM) must not open another.
  const open = github_('get', '/pulls?state=open&base=main&per_page=100')
    .filter(pr => String(pr.head && pr.head.ref || '').indexOf('gcpt-' + slug + '-') === 0)[0];
  if (open) {
    throw new Error('A pull request for ' + label + ' is already open: ' + open.html_url + '. Merge or close it on GitHub before opening another.');
  }
  const baseTree = github_('get', '/git/commits/' + base).tree.sha;
  const tree = files.map(f => ({
    path: f.path, mode: '100644', type: 'blob',
    sha: github_('post', '/git/blobs', {content: f.data, encoding: 'base64'}).sha,
  }));
  const newTree = github_('post', '/git/trees', {base_tree: baseTree, tree}).sha;
  const who = userEmail_();
  const commit = github_('post', '/git/commits', {
    message: 'GCPT ' + label + ' update (' + period + ' data)\n\nBuilt by the GCPT internal dashboard' + (who ? ' for ' + who : '') + '.',
    tree: newTree, parents: [base],
  }).sha;
  const branch = 'gcpt-' + slug + '-' + Utilities.formatDate(new Date(), 'UTC', 'yyyyMMdd-HHmmss');
  github_('post', '/git/refs', {ref: 'refs/heads/' + branch, sha: commit});
  const body = [
    'GCPT ' + label + ' release (' + period + ' data), built and checked in the GCPT internal dashboard (step 4).',
    '',
    'Changes the five dashboard datasets, the download workbook, and the config files (dataset names, "last updated" date, country summaries).',
    '',
    'Merging into main rebuilds the public dashboard on Heroku. After merging:',
    '- [ ] Flourish: update the x-axis ticks of the three time-series charts (28341797, 28341814, 28341833)',
    '- [ ] Check the live dashboard',
  ].join('\n');
  const pr = github_('post', '/pulls', {title: 'GCPT ' + label + ' update', head: branch, base: 'main', body});
  return {url: pr.html_url, number: pr.number, branch};
}

// Replace the four chart download files in place (same file, same link), after copying each
// previous version to the release folder.
function writePublicDownloads(period, downloads) {
  const properties = requirePublicPublisher_();
  if (!/^H[12] \d{4}$/.test(String(period)) || !Array.isArray(downloads)) throw new Error('Invalid download files.');
  const required = Object.keys(PUBLIC_DOWNLOAD_FILES);
  const suffixes = downloads.map(d => String(d && d.suffix || ''));
  if (suffixes.length !== required.length || new Set(suffixes).size !== required.length || required.some(x => suffixes.indexOf(x) < 0)) {
    throw new Error('The download package must contain exactly the four public Excel files. Rebuild it and try again.');
  }
  const folder = properties.getProperty('GCPT_RELEASE_FOLDER_ID');
  if (!folder) throw new Error('The release folder (GCPT_RELEASE_FOLDER_ID) is not set, so the current download files cannot be backed up. Nothing was changed.');
  const stamp = new Date().toISOString().replace(/:/g, '-');
  const prepared = downloads.map(d => {
    const target = PUBLIC_DOWNLOAD_FILES[d && d.suffix];
    if (!target || typeof d.data !== 'string') throw new Error('Unknown download file: ' + (d && d.suffix));
    const bytes = Utilities.base64Decode(d.data);
    if (bytes.length < 4 || bytes[0] !== 80 || bytes[1] !== 75 || bytes.length > 20 * 1024 * 1024) throw new Error('Not an Excel file: ' + d.suffix);
    return {suffix: d.suffix, target, bytes, backupUrl: ''};
  });
  // Finish every backup before changing any public file. If a backup fails, the current
  // downloads remain untouched.
  prepared.forEach(p => {
    const copy = Drive.Files.copy({name: 'Backup – ' + p.target.title + ' – before ' + period + ' – ' + stamp + '.xlsx', parents: [folder]},
      p.target.id, {supportsAllDrives: true, fields: 'id, webViewLink'});
    p.backupUrl = copy.webViewLink || ('https://drive.google.com/file/d/' + copy.id + '/view');
  });
  // If a replacement fails part-way, say exactly which files already carry the new data.
  const written = [];
  prepared.forEach(p => {
    const blob = Utilities.newBlob(p.bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', p.target.title + '.xlsx');
    try {
      Drive.Files.update({}, p.target.id, blob, {supportsAllDrives: true});
    } catch (error) {
      const left = prepared.filter(x => x !== p && written.indexOf(x) < 0).map(x => x.target.title);
      throw new Error('Could not replace "' + p.target.title + '": ' + (error.message || error) + '. ' +
        (written.length ? 'Already replaced with the new data: ' + written.map(x => x.target.title).join('; ') + '. ' : 'No download file was replaced. ') +
        'Still on the previous data: ' + [p.target.title].concat(left).join('; ') + '. ' +
        'Backups of all four previous files are in the release folder. Try again to finish, or restore the backups.');
    }
    written.push(p);
  });
  return prepared.map(p => ({suffix: p.suffix, title: p.target.title, url: 'https://drive.google.com/file/d/' + p.target.id + '/view', backupUrl: p.backupUrl}));
}

// Record the public dashboard hand-over on the release it was built from.
function recordPublicStep(id, props) {
  const properties = requirePublicPublisher_();
  if (!releaseRegister_(properties).all.some(x => x.id === id)) return false;
  const out = {};
  if (props && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+$/.test(String(props.publicPr || ''))) out.publicPr = String(props.publicPr);
  if (props && props.publicDownloadsAt) out.publicDownloadsAt = new Date().toISOString();
  if (Object.keys(out).length) setReleaseProperties_(id, out);
  return true;
}

// Shared figure links: a snapshot of one figure (its settings and the data behind it), so the link
// opens the figure in seconds without loading the whole release. Anyone who can open the dashboard
// can make and open one. Snapshots are kept, gzipped, in a "Shared figure links" folder inside the
// release folder (created on first use; Script Property GCPT_FIGURE_FOLDER_ID remembers it).
const FIGURE_LIMIT = 6 * 1024 * 1024;

function figureFolder_(properties) {
  const known = properties.getProperty('GCPT_FIGURE_FOLDER_ID');
  if (known) return known;
  const parent = properties.getProperty('GCPT_RELEASE_FOLDER_ID');
  if (!parent) throw new Error('The release folder has not been configured.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const again = properties.getProperty('GCPT_FIGURE_FOLDER_ID');
    if (again) return again;
    const folder = Drive.Files.create({name: 'Shared figure links', mimeType: 'application/vnd.google-apps.folder', parents: [parent]},
      null, {supportsAllDrives: true, fields: 'id'});
    properties.setProperty('GCPT_FIGURE_FOLDER_ID', folder.id);
    return folder.id;
  } finally {
    lock.releaseLock();
  }
}

function saveFigureSnapshot(text) {
  if (typeof text !== 'string' || !text.length || text.length > FIGURE_LIMIT) throw new Error('This figure is too large to share as a snapshot.');
  let snapshot;
  try { snapshot = JSON.parse(text); } catch (_) { snapshot = null; }
  if (!snapshot || snapshot.v !== 1 || typeof snapshot.code !== 'string' || typeof snapshot.view !== 'string' || !snapshot.data) {
    throw new Error('Not a figure snapshot.');
  }
  const properties = PropertiesService.getScriptProperties(), folder = figureFolder_(properties);
  const name = 'Figure ' + snapshot.view + ' ' + new Date().toISOString().replace(/:/g, '-') + '.json.gz';
  const blob = Utilities.gzip(Utilities.newBlob(text, 'application/json'), name);
  const file = Drive.Files.create({name, parents: [folder], appProperties: {figure: '1', view: snapshot.view.slice(0, 40), by: userEmail_()}},
    blob, {supportsAllDrives: true, fields: 'id'});
  return file.id;
}

function getFigureSnapshot(id) {
  if (!/^[A-Za-z0-9_-]{20,}$/.test(String(id || ''))) throw new Error('This shared figure link is not valid.');
  const properties = PropertiesService.getScriptProperties(), folder = properties.getProperty('GCPT_FIGURE_FOLDER_ID');
  let meta;
  try { meta = Drive.Files.get(id, {fields: 'parents, appProperties, trashed', supportsAllDrives: true}); } catch (_) { meta = null; }
  // Only snapshots in the figure folder can be opened this way.
  if (!meta || meta.trashed || !folder || (meta.parents || []).indexOf(folder) < 0 || !(meta.appProperties && meta.appProperties.figure)) {
    throw new Error('This shared figure is no longer available. Open the dashboard and share the figure again.');
  }
  const bytes = downloadDriveFile_(id);
  if (bytes.length > FIGURE_LIMIT) throw new Error('This shared figure is too large to open.');
  const text = Utilities.ungzip(Utilities.newBlob(bytes, 'application/x-gzip')).getDataAsString('UTF-8');
  return {canPublish: canPublish_(properties), snapshot: text};
}
