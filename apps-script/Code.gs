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
    const optional = ['capacity_factor_history.csv'];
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
