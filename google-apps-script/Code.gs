/**
 * Riya & Guvraj Wedding RSVP API
 *
 * Bind this Apps Script project to a PRIVATE Google Sheet.
 * Run setupWorkbook(), then seedDemoData() for a test workbook.
 * Deploy as a Web App: Execute as you; access: Anyone.
 *
 * Public endpoints accept JSON via POST (send as text/plain to avoid CORS preflight).
 * Never put guest data, household codes or spreadsheet IDs in the website source.
 */

const SHEETS = {
  households: 'Households',
  guests: 'Guests',
  responses: 'Responses',
  dietary: 'Dietary',
  settings: 'Settings',
  audit: 'AuditLog'
};

const HEADERS = {
  Households: ['householdId', 'codeHash', 'registrantGuestId', 'invitedJaggo', 'invitedAnandKaraj', 'invitedReception', 'active'],
  Guests: ['guestId', 'householdId', 'fullName', 'active'],
  Responses: ['householdId', 'guestId', 'eventId', 'attendance', 'updatedAt', 'updatedByGuestId'],
  Dietary: ['householdId', 'guestId', 'allergies', 'updatedAt', 'updatedByGuestId'],
  Settings: ['key', 'value'],
  AuditLog: ['timestamp', 'action', 'householdId', 'actorGuestId', 'details']
};

const EVENT_COLUMNS = {
  jaggo: 'invitedJaggo',
  'anand-karaj': 'invitedAnandKaraj',
  reception: 'invitedReception'
};

function setupWorkbook() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error('Open this script from the private RSVP spreadsheet.');

  Object.keys(HEADERS).forEach(function (name) {
    let sheet = spreadsheet.getSheetByName(name);
    if (!sheet) sheet = spreadsheet.insertSheet(name);
    const expected = HEADERS[name];
    const current = sheet.getLastRow() > 0
      ? sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), expected.length)).getValues()[0]
      : [];
    if (current.length && current.some(function (value, index) { return value && value !== expected[index]; })) {
      throw new Error('Unexpected header row in ' + name + '. Please check it before setup.');
    }
    sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
    sheet.setFrozenRows(1);
  });

  const settings = spreadsheet.getSheetByName(SHEETS.settings);
  if (settings.getLastRow() === 1) {
    settings.getRange(2, 1, 2, 2).setValues([
      ['RSVP_DEADLINE', '2027-09-01'],
      ['RSVP_ENABLED', 'TRUE']
    ]);
  }
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', spreadsheet.getId());
  return 'Workbook structure is ready. Run seedDemoData() in a test spreadsheet only.';
}

/**
 * Adds fictional records and predictable test codes.
 * Run ONLY in a separate test spreadsheet. Refuses to seed non-empty data sheets.
 */
function seedDemoData() {
  const ss = getSpreadsheet_();
  ['Households', 'Guests', 'Responses', 'Dietary'].forEach(function (name) {
    if (ss.getSheetByName(name).getLastRow() > 1) {
      throw new Error('Refusing to seed: ' + name + ' already contains data.');
    }
  });

  const households = [
    { id: 'HH-DEMO-001', code: 'DEMO-2027', registrant: 'G-DEMO-001', events: ['jaggo', 'anand-karaj', 'reception'], guests: [['G-DEMO-001', 'Amelia Shah'], ['G-DEMO-002', 'Dev Shah'], ['G-DEMO-003', 'Mira Shah']] },
    { id: 'HH-DEMO-002', code: 'SAMPLE-82', registrant: 'G-DEMO-004', events: ['jaggo', 'reception'], guests: [['G-DEMO-004', 'Oliver Patel'], ['G-DEMO-005', 'Sofia Patel']] },
    { id: 'HH-DEMO-003', code: 'TEST-4491', registrant: 'G-DEMO-006', events: ['anand-karaj'], guests: [['G-DEMO-006', 'Priya Singh'], ['G-DEMO-007', 'Arjun Singh']] }
  ];

  const householdRows = [];
  const guestRows = [];
  households.forEach(function (household) {
    householdRows.push([
      household.id,
      hashCode_(household.code),
      household.registrant,
      household.events.indexOf('jaggo') !== -1,
      household.events.indexOf('anand-karaj') !== -1,
      household.events.indexOf('reception') !== -1,
      true
    ]);
    household.guests.forEach(function (guest) {
      guestRows.push([guest[0], household.id, guest[1], true]);
    });
  });

  writeRows_(SHEETS.households, householdRows);
  writeRows_(SHEETS.guests, guestRows);
  audit_('DEMO_DATA_SEEDED', '', '', 'Fictional test households created');
  return 'Demo data created. Test codes: DEMO-2027, SAMPLE-82, TEST-4491.';
}

function doGet() {
  return json_({ ok: true, service: 'Riya & Guvraj RSVP API', status: 'ready' });
}

function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (payload.action === 'lookup') return json_(lookupHousehold_(payload));
    if (payload.action === 'submit') return json_(submitRsvp_(payload));
    return json_({ ok: false, error: 'Unable to process this request. Please try again.' });
  } catch (error) {
    console.error(error && error.stack ? error.stack : error);
    return json_({ ok: false, error: 'Unable to process this request. Please try again.' });
  }
}

function lookupHousehold_(payload) {
  const credentials = validateCredentials_(payload);
  throttle_(credentials.key);
  const household = findHousehold_(credentials.codeHash);
  if (!household || !isTrue_(household.active)) return lookupFailure_();

  const guests = getRows_(SHEETS.guests).filter(function (guest) {
    return guest.householdId === household.householdId && isTrue_(guest.active);
  });
  const registrant = guests.find(function (guest) {
    return normaliseName_(guest.fullName) === credentials.normalisedName;
  });
  if (!registrant) return lookupFailure_();

  const invitedEvents = Object.keys(EVENT_COLUMNS).filter(function (eventId) {
    return isTrue_(household[EVENT_COLUMNS[eventId]]);
  });
  const attendance = {};
  getRows_(SHEETS.responses).forEach(function (row) {
    if (row.householdId === household.householdId) {
      attendance[row.guestId + ':' + row.eventId] = row.attendance;
    }
  });
  const dietary = {};
  getRows_(SHEETS.dietary).forEach(function (row) {
    if (row.householdId === household.householdId) dietary[row.guestId] = row.allergies || '';
  });

  audit_('HOUSEHOLD_LOOKUP', household.householdId, registrant.guestId, 'Successful invitation lookup');
  return {
    ok: true,
    household: {
      householdId: household.householdId,
      registrant: registrant.fullName,
      members: guests.map(function (guest) { return { id: guest.guestId, name: guest.fullName }; }),
      invitedEvents: invitedEvents
    },
    responses: { attendance: attendance, dietary: dietary },
    rsvpOpen: isRsvpOpen_(),
    deadline: getSetting_('RSVP_DEADLINE') || '2027-09-01'
  };
}

function submitRsvp_(payload) {
  const credentials = validateCredentials_(payload);
  throttle_(credentials.key);
  if (!isRsvpOpen_()) return { ok: false, error: 'Online RSVPs have closed. Please contact the wedding hosts.' };

  const household = findHousehold_(credentials.codeHash);
  if (!household || !isTrue_(household.active)) return lookupFailure_();
  const guests = getRows_(SHEETS.guests).filter(function (guest) {
    return guest.householdId === household.householdId && isTrue_(guest.active);
  });
  const registrant = guests.find(function (guest) {
    return normaliseName_(guest.fullName) === credentials.normalisedName;
  });
  if (!registrant) return lookupFailure_();

  const invitedEvents = Object.keys(EVENT_COLUMNS).filter(function (eventId) {
    return isTrue_(household[EVENT_COLUMNS[eventId]]);
  });
  const allowedGuestIds = guests.map(function (guest) { return guest.guestId; });
  const attendance = Array.isArray(payload.attendance) ? payload.attendance : [];
  const dietary = Array.isArray(payload.dietary) ? payload.dietary : [];
  const expected = {};
  allowedGuestIds.forEach(function (guestId) {
    invitedEvents.forEach(function (eventId) { expected[guestId + ':' + eventId] = true; });
  });

  const seen = {};
  attendance.forEach(function (item) {
    const key = item.guestId + ':' + item.eventId;
    if (!expected[key] || seen[key] || ['yes', 'no'].indexOf(item.attendance) === -1) {
      throw new Error('Invalid attendance payload');
    }
    seen[key] = true;
  });
  if (Object.keys(seen).length !== Object.keys(expected).length) throw new Error('Incomplete attendance payload');

  const dietaryByGuest = {};
  dietary.forEach(function (item) {
    if (allowedGuestIds.indexOf(item.guestId) === -1 || Object.prototype.hasOwnProperty.call(dietaryByGuest, item.guestId)) {
      throw new Error('Invalid dietary payload');
    }
    const allergies = String(item.allergies || '').trim();
    if (allergies.length > 1000) throw new Error('Dietary note too long');
    dietaryByGuest[item.guestId] = allergies;
  });
  allowedGuestIds.forEach(function (guestId) {
    if (!Object.prototype.hasOwnProperty.call(dietaryByGuest, guestId)) dietaryByGuest[guestId] = '';
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    upsertAttendance_(household.householdId, registrant.guestId, attendance);
    upsertDietary_(household.householdId, registrant.guestId, dietaryByGuest);
    audit_('RSVP_SUBMITTED', household.householdId, registrant.guestId, 'Household RSVP updated');
  } finally {
    lock.releaseLock();
  }
  return { ok: true, message: 'Your household RSVP has been saved.' };
}

function validateCredentials_(payload) {
  const name = String(payload.fullName || '').trim();
  const code = String(payload.code || '').trim().toUpperCase();
  if (!name || !code || name.length > 120 || code.length > 40) throw new Error('Invalid credentials');
  const normalisedName = normaliseName_(name);
  const codeHash = hashCode_(code);
  return { normalisedName: normalisedName, codeHash: codeHash, key: hashCode_(normalisedName + ':' + code) };
}

function findHousehold_(codeHash) {
  return getRows_(SHEETS.households).find(function (row) { return row.codeHash === codeHash; }) || null;
}

function lookupFailure_() {
  return { ok: false, error: 'We couldn’t verify those details. Please check your invitation and try again.' };
}

function throttle_(key) {
  const cache = CacheService.getScriptCache();
  const cacheKey = 'attempt:' + key;
  const count = Number(cache.get(cacheKey) || 0);
  if (count >= 8) throw new Error('Too many attempts');
  cache.put(cacheKey, String(count + 1), 900);
}

function isRsvpOpen_() {
  if (String(getSetting_('RSVP_ENABLED')).toUpperCase() === 'FALSE') return false;
  const deadline = getSetting_('RSVP_DEADLINE') || '2027-09-01';
  const today = Utilities.formatDate(new Date(), 'Europe/London', 'yyyy-MM-dd');
  return today <= deadline;
}

function getSetting_(key) {
  const row = getRows_(SHEETS.settings).find(function (item) { return item.key === key; });
  return row ? String(row.value) : '';
}

function getSpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Run setupWorkbook() first.');
  return SpreadsheetApp.openById(id);
}

function getRows_(sheetName) {
  const sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getDataRange().getValues();
  const headers = values.shift();
  return values.filter(function (row) { return row.some(function (cell) { return cell !== ''; }); }).map(function (row) {
    const item = {};
    headers.forEach(function (header, index) { item[header] = row[index]; });
    return item;
  });
}

function writeRows_(sheetName, rows) {
  if (!rows.length) return;
  const sheet = getSpreadsheet_().getSheetByName(sheetName);
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

function upsertAttendance_(householdId, actorGuestId, items) {
  const sheet = getSpreadsheet_().getSheetByName(SHEETS.responses);
  const existing = getRows_(SHEETS.responses);
  const index = {};
  existing.forEach(function (row, i) { index[row.guestId + ':' + row.eventId] = i + 2; });
  const now = new Date();
  items.forEach(function (item) {
    const row = [householdId, item.guestId, item.eventId, item.attendance, now, actorGuestId];
    const rowNumber = index[item.guestId + ':' + item.eventId];
    if (rowNumber) sheet.getRange(rowNumber, 1, 1, row.length).setValues([row]);
    else sheet.appendRow(row);
  });
}

function upsertDietary_(householdId, actorGuestId, values) {
  const sheet = getSpreadsheet_().getSheetByName(SHEETS.dietary);
  const existing = getRows_(SHEETS.dietary);
  const index = {};
  existing.forEach(function (row, i) { index[row.guestId] = i + 2; });
  const now = new Date();
  Object.keys(values).forEach(function (guestId) {
    const row = [householdId, guestId, values[guestId], now, actorGuestId];
    const rowNumber = index[guestId];
    if (rowNumber) sheet.getRange(rowNumber, 1, 1, row.length).setValues([row]);
    else sheet.appendRow(row);
  });
}

function audit_(action, householdId, actorGuestId, details) {
  const sheet = getSpreadsheet_().getSheetByName(SHEETS.audit);
  if (sheet) sheet.appendRow([new Date(), action, householdId, actorGuestId, details]);
}

function normaliseName_(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

function hashCode_(value) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(value), Utilities.Charset.UTF_8);
  return bytes.map(function (byte) {
    const unsigned = (byte + 256) % 256;
    return ('0' + unsigned.toString(16)).slice(-2);
  }).join('');
}

function isTrue_(value) {
  return value === true || String(value).toUpperCase() === 'TRUE';
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
