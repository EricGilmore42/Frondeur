// Receives applications from the Frondeur open call form.
// Run setup() once, then deploy as a web app: execute as "Me", access "Anyone".

const SHOW = 'Real Life Matters';
const NOTIFY = 'contact@frondeurgallery.com';
// The end of January 17 in every time zone. Keep in step with js/apply.js.
const CLOSES = Date.parse('2027-01-18T12:00:00Z');
const MAX_PHOTO_BASE64 = 11 * 1024 * 1024;
const FIELDS = ['firstName', 'lastName', 'email', 'phone', 'location', 'instagram', 'website',
  'statement', 'bio', 'title', 'year', 'medium', 'size', 'link', 'meaning'];
const OPTIONAL = ['website', 'bio', 'link'];
const CHECKS = ['follows', 'original', 'display', 'consent'];

function setup() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('SHEET_ID')) return;
  const folder = DriveApp.createFolder('Frondeur: ' + SHOW + ' applications');
  const book = SpreadsheetApp.create('Frondeur: ' + SHOW + ' applications');
  const headers = ['Received'].concat(FIELDS, ['photo']);
  const sheet = book.getSheets()[0];
  sheet.appendRow(headers);
  sheet.setFrozenRows(1);
  DriveApp.getFileById(book.getId()).moveTo(folder);
  props.setProperties({ SHEET_ID: book.getId(), FOLDER_ID: folder.getId() });
  // Asks for email permission during setup, so the first real application doesn't fail on it.
  MailApp.getRemainingDailyQuota();
  console.log('Applications will be saved here: ' + folder.getUrl());
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.company) return reply({ ok: true });
    if (Date.now() >= CLOSES) return reply({ ok: false, error: 'closed' });
    validate(data);
    lock.waitLock(60000);
    save(data);
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function validate(data) {
  FIELDS.forEach((f) => {
    if (OPTIONAL.indexOf(f) === -1 && !text(data[f])) throw new Error('Missing ' + f);
  });
  CHECKS.forEach((f) => { if (data[f] !== 'on') throw new Error('Not confirmed: ' + f); });
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(text(data.email))) throw new Error('Invalid email');
  // "/9j/" is how every JPEG starts in base64.
  if (typeof data.photo !== 'string' || data.photo.length > MAX_PHOTO_BASE64 || data.photo.indexOf('/9j/') !== 0) {
    throw new Error('Invalid photo');
  }
}

function save(data) {
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  const key = 'done-' + text(data.id).slice(0, 60);
  if (cache.get(key)) return;

  const name = text(data.lastName) + ', ' + text(data.firstName);
  const folder = DriveApp.getFolderById(props.getProperty('FOLDER_ID'));
  const blob = Utilities.newBlob(Utilities.base64Decode(data.photo), 'image/jpeg', name + ' - ' + text(data.title) + '.jpg');
  const photoUrl = folder.createFile(blob).getUrl();
  const row = [new Date()].concat(FIELDS.map((f) => cell(data[f])), [photoUrl]);
  SpreadsheetApp.openById(props.getProperty('SHEET_ID')).getSheets()[0].appendRow(row);
  cache.put(key, '1', 21600);

  try {
    MailApp.sendEmail({
      to: NOTIFY,
      replyTo: text(data.email),
      subject: SHOW + ' application: ' + name,
      body: name + ' applied to ' + SHOW + '.\n\nImage: ' + photoUrl +
        '\nAll applications: https://docs.google.com/spreadsheets/d/' + props.getProperty('SHEET_ID'),
    });
  } catch (err) {
    // The application is already saved; a failed notification must not tell the artist it was lost.
    console.error(err);
  }
}

function text(value) {
  return String(value == null ? '' : value).trim().slice(0, 3000);
}

// A leading apostrophe stops Sheets from running an applicant's text as a formula.
function cell(value) {
  const t = text(value);
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
