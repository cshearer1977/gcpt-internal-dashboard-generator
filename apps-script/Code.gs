function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('GCPT internal dashboard generator')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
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
    if (release.version !== 1 || Object.keys(release.files).length !== expected.length ||
        !expected.every(name => typeof release.files[name] === 'string')) throw new Error();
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
