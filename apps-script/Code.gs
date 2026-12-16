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

function getDashboardState() {
  const properties = PropertiesService.getScriptProperties();
  const folder = properties.getProperty('GCPT_RELEASE_FOLDER_ID');
  const pointer = JSON.parse(properties.getProperty('GCPT_LATEST_RELEASE') || 'null');
  const canPublish = Boolean(folder && canPublish_(properties));
  if (!folder || !pointer || pointer.folder !== folder) return {canPublish, release: null};

  // Use Drive's media download endpoint, including for files in shared drives.
  const response = UrlFetchApp.fetch(
    'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(pointer.id) +
    '?alt=media&supportsAllDrives=true', {
      headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()},
      followRedirects: false, muteHttpExceptions: true,
    });
  if (response.getResponseCode() !== 200) {
    throw new Error('The saved dashboard could not be opened. Contact the project manager.');
  }
  const bytes = response.getContent();
  if (bytes.length > RELEASE_LIMIT) throw new Error('The saved dashboard exceeds the release size limit.');
  return {
    canPublish,
    release: {period: pointer.period, publishedAt: pointer.publishedAt, data: Utilities.base64Encode(bytes)},
  };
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
  return {ember: response.getContentText(), emissions, commitments: csv};
}

function publishDashboard(period, data) {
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
    const file = Drive.Files.create({name, parents: [folder]}, blob, {
      supportsAllDrives: true, fields: 'id',
    });
    // Keep the previous release active until the new upload succeeds.
    properties.setProperty('GCPT_LATEST_RELEASE', JSON.stringify({
      id: file.id, folder, period, publishedAt,
    }));
    return {period, publishedAt};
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
