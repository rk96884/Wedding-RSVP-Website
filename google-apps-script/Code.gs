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
  events: 'Events',
  householdEvents: 'HouseholdEvents',
  responses: 'Responses',
  dietary: 'Dietary',
  settings: 'Settings',
  audit: 'AuditLog'
};

const HEADERS = {
  Households: ['householdId', 'guestListSide', 'codeHash', 'registrantGuestId', 'active'],
  Guests: ['guestId', 'householdId', 'fullName', 'active'],
  Events: ['eventId', 'name', 'date', 'hostSide', 'details', 'active'],
  HouseholdEvents: ['householdId', 'eventId'],
  Responses: ['householdId', 'guestId', 'eventId', 'attendance', 'updatedAt', 'updatedByGuestId'],
  Dietary: ['householdId', 'guestId', 'allergies', 'updatedAt', 'updatedByGuestId'],
  Settings: ['key', 'value'],
  AuditLog: ['timestamp', 'action', 'householdId', 'actorGuestId', 'details']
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
  ['Households', 'Guests', 'Events', 'HouseholdEvents', 'Responses', 'Dietary'].forEach(function (name) {
    if (ss.getSheetByName(name).getLastRow() > 1) {
      throw new Error('Refusing to seed: ' + name + ' already contains data.');
    }
  });

  const events = [
    ['jaggo', "Riya's Jaggo", '2027-10-16', 'bride', 'Dinner, dance and music', true],
    ['anand-karaj', 'Anand Karaj', '2027-10-22', 'both', 'Wedding ceremony and Guru Ka Langar', true],
    ['reception', 'Wedding Reception', '2027-10-23', 'both', 'Shared wedding reception', true],
    ['guvraj-mehndi', "Guvraj's Mehndi", '2027-10-20', 'groom', 'Fictional test event – replace details', true],
    ['guvraj-sangeet', "Guvraj's Sangeet", '2027-10-21', 'groom', 'Fictional test event – replace details', true]
  ];
  const households = [
    { id: 'HH-DEMO-001', side: 'bride', code: 'DEMO-2027', registrant: 'G-DEMO-001', events: ['jaggo', 'anand-karaj', 'reception'], guests: [['G-DEMO-001', 'Amelia Shah'], ['G-DEMO-002', 'Dev Shah'], ['G-DEMO-003', 'Mira Shah']] },
    { id: 'HH-DEMO-002', side: 'groom', code: 'SAMPLE-82', registrant: 'G-DEMO-004', events: ['reception', 'guvraj-mehndi', 'guvraj-sangeet'], guests: [['G-DEMO-004', 'Oliver Patel'], ['G-DEMO-005', 'Sofia Patel']] },
    { id: 'HH-DEMO-003', side: 'bride', code: 'TEST-4491', registrant: 'G-DEMO-006', events: ['anand-karaj'], guests: [['G-DEMO-006', 'Priya Singh'], ['G-DEMO-007', 'Arjun Singh']] }
  ];
  const householdRows = [];
  const guestRows = [];
  const householdEventRows = [];
  households.forEach(function (household) {
    householdRows.push([household.id, household.side, hashCode_(household.code), household.registrant, true]);
    household.events.forEach(function (eventId) { householdEventRows.push([household.id, eventId]); });
    household.guests.forEach(function (guest) { guestRows.push([guest[0], household.id, guest[1], true]); });
  });
  writeRows_(SHEETS.events, events);
  writeRows_(SHEETS.households, householdRows);
  writeRows_(SHEETS.guests, guestRows);
  writeRows_(SHEETS.householdEvents, householdEventRows);
  audit_('DEMO_DATA_SEEDED', '', '', 'Fictional test households created');
  return 'Demo data created. Test codes: DEMO-2027, SAMPLE-82, TEST-4491.';
}

function doGet() {
  return json_({ ok: true, service: 'Riya & Guvraj RSVP API', status: 'ready' });
}

function doPost(e) {
  const genericError = { ok: false, error: 'Unable to process this request. Please try again.' };

  try {
    const contents = e && e.postData && e.postData.contents;

    if (typeof contents !== 'string' || !contents.trim()) {
      return json_(genericError);
    }

    // RSVP submissions are small; reject unexpectedly large request bodies.
    if (contents.length > 50 * 1024) {
      return json_(genericError);
    }

    let payload;
    try {
      payload = JSON.parse(contents);
    } catch (parseError) {
      // Invalid client JSON is expected input validation, not a server error.
      return json_(genericError);
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return json_(genericError);
    }

    if (payload.action === 'adminOverview') return json_(adminOverview_(payload));
    if (payload.action === 'adminHouseholds') return json_(adminHouseholds_(payload));
    if (payload.action === 'adminUpdateHousehold') return json_(adminUpdateHousehold_(payload));
    if (payload.action === 'lookup') return json_(lookupHousehold_(payload));
    if (payload.action === 'submit') return json_(submitRsvp_(payload));
    return json_(genericError);
  } catch (error) {
    console.error(error && error.stack ? error.stack : error);
    return json_(genericError);
  }
}

/**
 * Private admin overview endpoint. Requests must come through the authenticated
 * Cloudflare Pages Function, which injects ADMIN_API_SECRET server-side.
 * Never expose this secret to browser code.
 */
function adminOverview_(payload) {
  const expectedSecret = PropertiesService.getScriptProperties().getProperty('ADMIN_API_SECRET') || '';
  const suppliedSecret = String(payload.adminSecret || '');
  if (!expectedSecret || !constantTimeEquals_(expectedSecret, suppliedSecret)) {
    return { ok: false, error: 'Unauthorised' };
  }

  const households = getRows_(SHEETS.households).filter(function (row) { return isTrue_(row.active); });
  const guests = getRows_(SHEETS.guests).filter(function (row) { return isTrue_(row.active); });
  const events = getRows_(SHEETS.events).filter(function (row) { return isTrue_(row.active); });
  const householdEvents = getRows_(SHEETS.householdEvents);
  const responses = getRows_(SHEETS.responses);
  const activeHouseholdIds = {};
  const activeEventIds = {};
  const guestsByHousehold = {};

  households.forEach(function (row) { activeHouseholdIds[row.householdId] = true; });
  events.forEach(function (row) { activeEventIds[row.eventId] = true; });
  guests.forEach(function (row) {
    guestsByHousehold[row.householdId] = (guestsByHousehold[row.householdId] || 0) + 1;
  });

  let expectedResponses = 0;
  householdEvents.forEach(function (row) {
    if (activeHouseholdIds[row.householdId] && activeEventIds[row.eventId]) {
      expectedResponses += guestsByHousehold[row.householdId] || 0;
    }
  });

  const validGuestIds = {};
  guests.forEach(function (row) { validGuestIds[row.guestId] = true; });
  const validHouseholdIds = activeHouseholdIds;
  const validResponseKeys = {};
  responses.forEach(function (row) {
    if (validHouseholdIds[row.householdId] && validGuestIds[row.guestId] && activeEventIds[row.eventId]) {
      validResponseKeys[row.householdId + ':' + row.guestId + ':' + row.eventId] = true;
    }
  });

  const eventOverview = [];
  ['bride', 'groom'].forEach(function (guestListSide) {
    events.forEach(function (event) {
      const invitedHouseholdIds = {};
      let invitedGuests = 0;
      householdEvents.forEach(function (assignment) {
        const household = households.find(function (row) {
          return row.householdId === assignment.householdId && row.guestListSide === guestListSide;
        });
        if (assignment.eventId === event.eventId && household) {
          invitedHouseholdIds[assignment.householdId] = true;
          invitedGuests += guestsByHousehold[assignment.householdId] || 0;
        }
      });

      if (!invitedGuests) return;

      let submitted = 0;
      let attending = 0;
      let notAttending = 0;
      responses.forEach(function (row) {
        if (
          row.eventId === event.eventId &&
          invitedHouseholdIds[row.householdId] &&
          validGuestIds[row.guestId] &&
          validHouseholdIds[row.householdId] &&
          (row.attendance === 'yes' || row.attendance === 'no')
        ) {
          submitted++;
          if (row.attendance === 'yes') attending++;
          if (row.attendance === 'no') notAttending++;
        }
      });

      eventOverview.push({
        eventId: event.eventId,
        guestListSide: guestListSide,
        name: event.name,
        date: event.date || '',
        invitedHouseholds: Object.keys(invitedHouseholdIds).length,
        invitedGuests: invitedGuests,
        submittedResponses: submitted,
        outstandingResponses: Math.max(0, invitedGuests - submitted),
        attending: attending,
        notAttending: notAttending
      });
    });
  });

  return {
    ok: true,
    overview: {
      households: households.length,
      brideHouseholds: households.filter(function (row) { return row.guestListSide === 'bride'; }).length,
      groomHouseholds: households.filter(function (row) { return row.guestListSide === 'groom'; }).length,
      guests: guests.length,
      activeEvents: events.length,
      expectedResponses: expectedResponses,
      submittedResponses: Object.keys(validResponseKeys).length,
      outstandingResponses: Math.max(0, expectedResponses - Object.keys(validResponseKeys).length),
      rsvpEnabled: String(getSetting_('RSVP_ENABLED')).trim().toUpperCase() === 'TRUE',
      deadline: getSetting_('RSVP_DEADLINE') || '',
      eventOverview: eventOverview
    }
  };
}


/**
 * Returns household directory data for authenticated hosts only.
 * Invitation hashes and codes are never returned.
 */
function adminHouseholds_(payload) {
  const expectedSecret = PropertiesService.getScriptProperties().getProperty('ADMIN_API_SECRET') || '';
  const suppliedSecret = String(payload.adminSecret || '');
  if (!expectedSecret || !constantTimeEquals_(expectedSecret, suppliedSecret)) {
    return { ok: false, error: 'Unauthorised' };
  }

  const households = getRows_(SHEETS.households).filter(function (row) { return isTrue_(row.active); });
  const guests = getRows_(SHEETS.guests).filter(function (row) { return isTrue_(row.active); });
  const events = getRows_(SHEETS.events).filter(function (row) { return isTrue_(row.active); });
  const assignments = getRows_(SHEETS.householdEvents);

  const result = households.map(function (household) {
    const members = guests.filter(function (guest) {
      return guest.householdId === household.householdId;
    }).map(function (guest) {
      return { guestId: guest.guestId, fullName: guest.fullName };
    });

    const invitedEvents = assignments.filter(function (assignment) {
      return assignment.householdId === household.householdId;
    }).map(function (assignment) {
      const event = events.find(function (item) { return item.eventId === assignment.eventId; });
      return event ? { eventId: event.eventId, name: event.name, date: event.date || '' } : null;
    }).filter(function (event) { return event !== null; });

    return {
      householdId: household.householdId,
      guestListSide: household.guestListSide,
      members: members,
      invitedEvents: invitedEvents
    };
  });

  return { ok: true, households: result, activeEvents: events.map(function (event) { return { eventId: event.eventId, name: event.name, date: event.date || '', hostSide: event.hostSide }; }) };
}


/**
 * Updates a household through the authenticated admin Pages Function.
 * Invitation hashes are never read or returned by this operation.
 * Removed guests are deactivated (not deleted) to preserve response history.
 */
function adminUpdateHousehold_(payload) {
  const expectedSecret = PropertiesService.getScriptProperties().getProperty('ADMIN_API_SECRET') || '';
  const suppliedSecret = String(payload.adminSecret || '');
  if (!expectedSecret || !constantTimeEquals_(expectedSecret, suppliedSecret)) {
    return { ok: false, error: 'Unauthorised' };
  }

  const householdId = String(payload.householdId || '').trim();
  const guestListSide = String(payload.guestListSide || '').trim();
  const submittedMembers = payload.members;
  const submittedEventIds = payload.eventIds;

  if (!householdId || !['bride', 'groom'].includes(guestListSide) ||
      !Array.isArray(submittedMembers) || !submittedMembers.length ||
      submittedMembers.length > 30 || !Array.isArray(submittedEventIds) ||
      submittedEventIds.length > 30) {
    return { ok: false, error: 'Please check the household details and try again.' };
  }

  const cleanMembers = [];
  const seenGuestIds = {};
  for (let i = 0; i < submittedMembers.length; i++) {
    const member = submittedMembers[i];
    if (!member || typeof member !== 'object' || Array.isArray(member)) {
      return { ok: false, error: 'Invalid household member details.' };
    }
    const guestId = String(member.guestId || '').trim();
    const fullName = String(member.fullName || '').trim().replace(/\\s+/g, ' ');
    if (fullName.length < 2 || fullName.length > 120 || (guestId && seenGuestIds[guestId])) {
      return { ok: false, error: 'Each guest must have a unique ID and a name between 2 and 120 characters.' };
    }
    if (guestId) seenGuestIds[guestId] = true;
    cleanMembers.push({ guestId: guestId, fullName: fullName });
  }

  const cleanEventIds = [];
  const seenEventIds = {};
  for (let i = 0; i < submittedEventIds.length; i++) {
    const eventId = String(submittedEventIds[i] || '').trim();
    if (!eventId || seenEventIds[eventId]) return { ok: false, error: 'Invalid or duplicate event assignment.' };
    seenEventIds[eventId] = true;
    cleanEventIds.push(eventId);
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const householdSheet = getSpreadsheet_().getSheetByName(SHEETS.households);
    const guestSheet = getSpreadsheet_().getSheetByName(SHEETS.guests);
    const assignmentSheet = getSpreadsheet_().getSheetByName(SHEETS.householdEvents);
    const householdRows = getRows_(SHEETS.households);
    const household = householdRows.find(function (row) { return row.householdId === householdId; });
    if (!household || !isTrue_(household.active)) {
      return { ok: false, error: 'Household not found.' };
    }

    const activeEvents = getRows_(SHEETS.events).filter(function (row) {
      return isTrue_(row.active);
    });
    const allowedEventIds = {};
    activeEvents.forEach(function (event) {
      allowedEventIds[event.eventId] = event.hostSide === 'both' || event.hostSide === guestListSide;
    });
    if (cleanEventIds.some(function (eventId) { return !allowedEventIds[eventId]; })) {
      return { ok: false, error: 'One or more selected events are unavailable to this guest list.' };
    }

    const existingGuests = getRows_(SHEETS.guests);
    const existingForHousehold = existingGuests.filter(function (guest) {
      return guest.householdId === householdId;
    });
    const existingById = {};
    existingForHousehold.forEach(function (guest) { existingById[guest.guestId] = guest; });

    for (let i = 0; i < cleanMembers.length; i++) {
      const member = cleanMembers[i];
      if (member.guestId && !existingById[member.guestId]) {
        return { ok: false, error: 'A submitted guest does not belong to this household.' };
      }
    }

    const retainedIds = {};
    cleanMembers.forEach(function (member) {
      if (member.guestId) retainedIds[member.guestId] = true;
    });

    const now = new Date();
    const allGuestValues = guestSheet.getDataRange().getValues();
    const guestHeaders = allGuestValues[0];
    const guestIndex = {};
    guestHeaders.forEach(function (header, index) { guestIndex[header] = index; });

    existingForHousehold.forEach(function (guest) {
      if (!retainedIds[guest.guestId] && isTrue_(guest.active)) {
        const rowIndex = allGuestValues.findIndex(function (row, index) {
          return index > 0 && row[guestIndex.guestId] === guest.guestId;
        });
        if (rowIndex > 0) guestSheet.getRange(rowIndex + 1, guestIndex.active + 1).setValue(false);
      }
    });

    const activeIds = [];
    cleanMembers.forEach(function (member) {
      let guestId = member.guestId;
      if (guestId) {
        const rowIndex = allGuestValues.findIndex(function (row, index) {
          return index > 0 && row[guestIndex.guestId] === guestId;
        });
        const rowNumber = rowIndex + 1;
        guestSheet.getRange(rowNumber, guestIndex.fullName + 1).setValue(member.fullName);
        guestSheet.getRange(rowNumber, guestIndex.active + 1).setValue(true);
      } else {
        guestId = 'G-' + Utilities.getUuid().replace(/-/g, '').toUpperCase();
        guestSheet.appendRow([guestId, householdId, member.fullName, true]);
      }
      activeIds.push(guestId);
    });

    if (activeIds.indexOf(household.registrantGuestId) === -1) {
      const householdValues = householdSheet.getDataRange().getValues();
      const headers = householdValues[0];
      const idColumn = headers.indexOf('householdId');
      const registrantColumn = headers.indexOf('registrantGuestId');
      const rowIndex = householdValues.findIndex(function (row, index) {
        return index > 0 && row[idColumn] === householdId;
      });
      householdSheet.getRange(rowIndex + 1, registrantColumn + 1).setValue(activeIds[0]);
    }

    const householdValues = householdSheet.getDataRange().getValues();
    const householdHeaders = householdValues[0];
    const sideColumn = householdHeaders.indexOf('guestListSide');
    const householdIdColumn = householdHeaders.indexOf('householdId');
    const householdRowIndex = householdValues.findIndex(function (row, index) {
      return index > 0 && row[householdIdColumn] === householdId;
    });
    householdSheet.getRange(householdRowIndex + 1, sideColumn + 1).setValue(guestListSide);

    const assignmentValues = assignmentSheet.getDataRange().getValues();
    const retainedAssignments = [assignmentValues[0]];
    for (let i = 1; i < assignmentValues.length; i++) {
      if (assignmentValues[i][0] !== householdId) retainedAssignments.push(assignmentValues[i]);
    }
    assignmentSheet.clearContents();
    assignmentSheet.getRange(1, 1, retainedAssignments.length, 2).setValues(retainedAssignments);
    if (cleanEventIds.length) {
      assignmentSheet.getRange(assignmentSheet.getLastRow() + 1, 1, cleanEventIds.length, 2)
        .setValues(cleanEventIds.map(function (eventId) { return [householdId, eventId]; }));
    }

    audit_('ADMIN_HOUSEHOLD_UPDATED', householdId, '', 'Side updated; active members: ' + activeIds.length + '; event assignments: ' + cleanEventIds.length);
  } finally {
    lock.releaseLock();
  }

  return adminHouseholds_({ adminSecret: suppliedSecret });
}

function constantTimeEquals_(left, right) {
  if (!left || !right || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function lookupHousehold_(payload) {
  const credentials = validateCredentials_(payload);
  throttle_(credentials);
    if (!isRsvpOpen_()) {
    return {
      ok: false,
      error: 'Online RSVPs have closed. Please contact the wedding hosts.'
    };
  }
  const household = findHousehold_(credentials.codeHash);
  if (!household || !isTrue_(household.active)) return lookupFailure_();

  const guests = getRows_(SHEETS.guests).filter(function (guest) {
    return guest.householdId === household.householdId && isTrue_(guest.active);
  });
  const registrant = guests.find(function (guest) {
    return normaliseName_(guest.fullName) === credentials.normalisedName;
  });
  if (!registrant) return lookupFailure_();

  const sessionToken = createSession_(credentials, household);
  const invitedEvents = getInvitedEvents_(household.householdId);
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
    sessionToken: sessionToken,
    household: {
      householdId: household.householdId,
      guestListSide: household.guestListSide,
      registrant: registrant.fullName,
      members: guests.map(function (guest) { return { id: guest.guestId, name: guest.fullName }; }),
      invitedEvents: invitedEvents.map(function (event) { return event.eventId; }),
      events: invitedEvents
    },
    responses: { attendance: attendance, dietary: dietary },
    rsvpOpen: isRsvpOpen_(),
    deadline: getSetting_('RSVP_DEADLINE') || '2027-09-01'
  };
}

function submitRsvp_(payload) {
  const session = getSession_(payload.sessionToken);
  throttleSession_(payload.sessionToken, session);

  if (!isRsvpOpen_()) {
    return { ok: false, error: 'Online RSVPs have closed. Please contact the wedding hosts.' };
  }

  const household = findHousehold_(session.codeHash);
  if (
    !household ||
    !isTrue_(household.active) ||
    household.householdId !== session.householdId
  ) {
    return lookupFailure_();
  }

  const guests = getRows_(SHEETS.guests).filter(function (guest) {
    return guest.householdId === household.householdId && isTrue_(guest.active);
  });

  const registrant = guests.find(function (guest) {
    return normaliseName_(guest.fullName) === session.normalisedName;
  });

  if (!registrant) return lookupFailure_();

  const invitedEvents = getInvitedEvents_(household.householdId);
 
  const allowedGuestIds = guests.map(function (guest) {
    return guest.guestId;
  });

  if (!allowedGuestIds.length || !invitedEvents.length) {
    throw new Error('No active invited guests or events');
  }

  const attendance = Array.isArray(payload.attendance) ? payload.attendance : [];
  if (!Array.isArray(payload.dietary)) {
    throw new Error('Invalid dietary payload');
  }
  const dietary = payload.dietary;

  const expected = {};
  allowedGuestIds.forEach(function (guestId) {
    invitedEvents.forEach(function (event) {
      expected[guestId + ':' + event.eventId] = true;
    });
  });

  const seen = {};

  attendance.forEach(function (item) {
    if (!item || typeof item !== 'object') {
      throw new Error('Invalid attendance payload');
    }

    const guestId = String(item.guestId || '');
    const eventId = String(item.eventId || '');
    const key = guestId + ':' + eventId;

    if (
      !expected[key] ||
      seen[key] ||
      ['yes', 'no'].indexOf(item.attendance) === -1
    ) {
      throw new Error('Invalid attendance payload');
    }

    seen[key] = true;
  });

  if (Object.keys(seen).length !== Object.keys(expected).length) {
    throw new Error('Incomplete attendance payload');
  }

  const dietaryByGuest = {};

  dietary.forEach(function (item) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('Invalid dietary payload');
    }

    const guestId = String(item.guestId || '');

    if (
      allowedGuestIds.indexOf(guestId) === -1 ||
      Object.prototype.hasOwnProperty.call(dietaryByGuest, guestId) ||
      typeof item.allergies !== 'string'
    ) {
      throw new Error('Invalid dietary payload');
    }

    const allergies = item.allergies.trim();

    if (allergies.length > 1000) {
      throw new Error('Dietary note too long');
    }

    dietaryByGuest[guestId] = allergies;
  });

  if (Object.keys(dietaryByGuest).length !== allowedGuestIds.length) {
    throw new Error('Incomplete dietary payload');
  }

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

function getInvitedEvents_(householdId) {
  const eventIds = getRows_(SHEETS.householdEvents).filter(function (row) {
    return row.householdId === householdId;
  }).map(function (row) { return row.eventId; });
  return getRows_(SHEETS.events).filter(function (event) {
    return eventIds.indexOf(event.eventId) !== -1 && isTrue_(event.active);
  });
}

function findHousehold_(codeHash) {
  return getRows_(SHEETS.households).find(function (row) { return row.codeHash === codeHash; }) || null;
}

function lookupFailure_() {
  return { ok: false, error: 'We couldn’t verify those details. Please check your invitation and try again.' };
}


function throttle_(credentials) {
  const cache = CacheService.getScriptCache();

  const keys = [
    'attempt:code:' + credentials.codeHash,
    'attempt:pair:' + credentials.key
  ];

  const lock = LockService.getScriptLock();
  lock.waitLock(5000);

  try {
    // Check both limits before incrementing either counter.
    keys.forEach(function (cacheKey) {
      const count = Number(cache.get(cacheKey) || 0);

      if (count >= 8) {
        throw new Error('Too many attempts');
      }
    });

    // Increment both counters while holding the lock.
    keys.forEach(function (cacheKey) {
      const count = Number(cache.get(cacheKey) || 0);
      cache.put(cacheKey, String(count + 1), 900);
    });
  } finally {
    lock.releaseLock();
  }
}


function isRsvpOpen_() {
  // Fail closed unless the setting is explicitly enabled.
  const enabled = String(getSetting_('RSVP_ENABLED')).trim().toUpperCase();
  if (enabled !== 'TRUE') return false;

  // Accept only a real calendar date in YYYY-MM-DD format.
  const deadline = String(getSetting_('RSVP_DEADLINE')).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return false;

  const parts = deadline.split('-').map(Number);
  const deadlineDate = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));

  if (
    deadlineDate.getUTCFullYear() !== parts[0] ||
    deadlineDate.getUTCMonth() !== parts[1] - 1 ||
    deadlineDate.getUTCDate() !== parts[2]
  ) {
    return false;
  }

  const today = Utilities.formatDate(new Date(), 'Europe/London', 'yyyy-MM-dd');
  return today <= deadline;
}


function getSetting_(key) {
  const row = getRows_(SHEETS.settings).find(function (item) {
    return item.key === key;
  });

  if (!row) return '';

  const value = row.value;

  if (key === 'RSVP_DEADLINE' && value instanceof Date) {
    return Utilities.formatDate(
      value,
      'Europe/London',
      'yyyy-MM-dd'
    );
  }

  return String(value).trim();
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
    
headers.forEach(function (header, index) {
  let value = row[index];

  if (header === 'date' && value instanceof Date) {
    value = Utilities.formatDate(
      value,
      'Europe/London',
      'yyyy-MM-dd'
    );
  }

  item[header] = value;
});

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

  existing.forEach(function (row, i) {
    const key = row.householdId + ':' + row.guestId + ':' + row.eventId;
    index[key] = i + 2;
  });

  const now = new Date();

  items.forEach(function (item) {
    const row = [
      householdId,
      item.guestId,
      item.eventId,
      item.attendance,
      now,
      actorGuestId
    ];

    const key = householdId + ':' + item.guestId + ':' + item.eventId;
    const rowNumber = index[key];

    if (rowNumber) {
      sheet.getRange(rowNumber, 1, 1, row.length).setValues([row]);
    } else {
      sheet.appendRow(row);
    }
  });
}

function upsertDietary_(householdId, actorGuestId, values) {
  const sheet = getSpreadsheet_().getSheetByName(SHEETS.dietary);
  const existing = getRows_(SHEETS.dietary);
  const index = {};

  existing.forEach(function (row, i) {
    const key = row.householdId + ':' + row.guestId;
    index[key] = i + 2;
  });

  const now = new Date();

  Object.keys(values).forEach(function (guestId) {
    const row = [
      householdId,
      guestId,
      values[guestId],
      now,
      actorGuestId
    ];

    const key = householdId + ':' + guestId;
    const rowNumber = index[key];

    if (rowNumber) {
      sheet.getRange(rowNumber, 1, 1, row.length).setValues([row]);
    } else {
      sheet.appendRow(row);
    }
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


function createSession_(credentials, household) {
  const token = Utilities.getUuid().replace(/-/g, '') +
    Utilities.getUuid().replace(/-/g, '');

  const expiresAt = Date.now() + (30 * 60 * 1000);

  const session = {
    householdId: household.householdId,
    normalisedName: credentials.normalisedName,
    codeHash: credentials.codeHash,
    expiresAt: expiresAt
  };

  const cacheKey = 'session:' + hashCode_(token);

  CacheService.getScriptCache().put(
    cacheKey,
    JSON.stringify(session),
    1800
  );

  return token;
}



function getSession_(token) {
  const sessionToken = String(token || '').trim();

  if (!/^[a-f0-9]{64}$/i.test(sessionToken)) {
    throw new Error('Invalid or expired session');
  }

  const cacheKey = 'session:' + hashCode_(sessionToken);
  const storedSession = CacheService.getScriptCache().get(cacheKey);

  if (!storedSession) {
    throw new Error('Invalid or expired session');
  }

  let session;

  try {
    session = JSON.parse(storedSession);
  } catch (error) {
    throw new Error('Invalid or expired session');
  }

  if (
    !session ||
    typeof session.householdId !== 'string' ||
    !session.householdId ||
    typeof session.normalisedName !== 'string' ||
    !session.normalisedName ||
    typeof session.codeHash !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(session.codeHash) ||
    typeof session.expiresAt !== 'number' ||
    !Number.isFinite(session.expiresAt) ||
    Date.now() >= session.expiresAt
  ) {
    throw new Error('Invalid or expired session');
  }

  return session;
}


function throttleSession_(sessionToken, session) {
  const cache = CacheService.getScriptCache();

  const keys = [
    'attempt:session:' + hashCode_(sessionToken),
    'attempt:submit-household:' + hashCode_(session.householdId)
  ];

  // Serialise counter updates to reduce concurrent bypasses.
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);

  try {
    keys.forEach(function (cacheKey) {
      const count = Number(cache.get(cacheKey) || 0);

      if (count >= 8) {
        throw new Error('Too many submission attempts');
      }
    });

    keys.forEach(function (cacheKey) {
      const count = Number(cache.get(cacheKey) || 0);
      cache.put(cacheKey, String(count + 1), 900);
    });
  } finally {
    lock.releaseLock();
  }
}


function testInvalidDietary() {
  const lookup = lookupHousehold_({
    fullName: 'Amelia Shah',
    code: 'DEMO-2027'
  });

  const attendance = [];
  lookup.household.members.forEach(function (guest) {
    lookup.household.events.forEach(function (event) {
      attendance.push({
        guestId: guest.id,
        eventId: event.eventId,
        attendance: 'yes'
      });
    });
  });

  const dietary = lookup.household.members.map(function (guest) {
    return {
      guestId: guest.id,
      allergies: ''
    };
  });

  // Deliberately provide a non-string dietary value.
  dietary[0].allergies = 'A'.repeat(1001);

  try {
    submitRsvp_({
      sessionToken: lookup.sessionToken,
      attendance: attendance,
      dietary: dietary
    });

    throw new Error('FAIL: Invalid dietary information was accepted');
  } catch (error) {
    if (
    error.message === 'Invalid dietary payload' ||
    error.message === 'Dietary note too long'
  ) {
    console.log('PASS: Invalid dietary information was rejected.');
    return;
  }

    throw error;
  }
}

function testInvalidAttendance() {
  const lookup = lookupHousehold_({
    fullName: 'Amelia Shah',
    code: 'DEMO-2027'
  });

  const attendance = [];
  lookup.household.members.forEach(function (guest) {
    lookup.household.events.forEach(function (event) {
      attendance.push({
        guestId: guest.id,
        eventId: event.eventId,
        attendance: 'yes'
      });
    });
  });

  // Deliberately introduce an invalid attendance value.
  attendance[0].attendance = 'maybe';

  try {
    submitRsvp_({
      sessionToken: lookup.sessionToken,
      attendance: attendance,
      dietary: []
    });

    throw new Error('FAIL: Invalid attendance was accepted');
  } catch (error) {
    if (error.message === 'Invalid attendance payload') {
      console.log('PASS: Invalid attendance was rejected.');
      return;
    }

    throw error;
  }
}


function testSubmissionRateLimit() {
  const testToken = 'RATE-LIMIT-TEST-' + Utilities.getUuid();
  const testSession = {
    householdId: 'HH-RATE-TEST'
  };

  let blocked = false;

  for (let i = 1; i <= 9; i++) {
    try {
      throttleSession_(testToken, testSession);
      console.log('Attempt ' + i + ': allowed');
    } catch (error) {
      console.log('Attempt ' + i + ': blocked — ' + error.message);
      blocked = true;
    }
  }

  if (!blocked) {
    throw new Error('FAIL: Rate limiter did not block the ninth attempt');
  }

  console.log('PASS: Excessive submission attempts were blocked.');
}


function testInvalidSession() {
  try {
    submitRsvp_({
      sessionToken: 'INVALID-SESSION-TOKEN',
      attendance: [],
      dietary: []
    });

    throw new Error('FAIL: Invalid session was accepted');
  } catch (error) {
    if (error.message === 'Invalid or expired session') {
      console.log('PASS: Invalid session was rejected.');
      return;
    }

    throw error;
  }
}


function testSessionSubmission() {
  const lookup = lookupHousehold_({
    fullName: 'Amelia Shah',
    code: 'DEMO-2027'
  });

  if (!lookup.ok || !lookup.sessionToken) {
    throw new Error('Session lookup failed');
  }

  const attendance = [];
  lookup.household.members.forEach(function (guest) {
    lookup.household.events.forEach(function (event) {
      attendance.push({
        guestId: guest.id,
        eventId: event.eventId,
        attendance: 'yes'
      });
    });
  });

  const dietary = lookup.household.members.map(function (guest) {
    return {
      guestId: guest.id,
      allergies: guest.id === 'G-DEMO-002' ? 'Peanut allergy' : ''
    };
  });

  const result = submitRsvp_({
    sessionToken: lookup.sessionToken,
    attendance: attendance,
    dietary: dietary
  });

  console.log(JSON.stringify(result, null, 2));
}


function testHouseholdLookups() {
  const tests = [
    { fullName: 'Amelia Shah', code: 'DEMO-2027' },
    { fullName: 'Oliver Patel', code: 'SAMPLE-82' },
    { fullName: 'Priya Singh', code: 'TEST-4491' }
  ];

  tests.forEach(function (test) {
    const result = lookupHousehold_(test);

    console.log(JSON.stringify({
      testedName: test.fullName,
      result: result
    }, null, 2));
  });
}


function testRsvpSubmission() {
  const credentials = {
    fullName: 'Amelia Shah',
    code: 'DEMO-2027'
  };

  // Step 1: Authenticate and obtain a fresh session token.
  const lookup = lookupHousehold_(credentials);

  if (!lookup.ok || !lookup.sessionToken) {
    throw new Error('Test lookup failed: ' + JSON.stringify(lookup));
  }

  console.log('LOOKUP SUCCESSFUL');

  // Step 2: Submit using the session token.
  const payload = {
    sessionToken: lookup.sessionToken,

    attendance: [
      { guestId: 'G-DEMO-001', eventId: 'jaggo', attendance: 'yes' },
      { guestId: 'G-DEMO-001', eventId: 'anand-karaj', attendance: 'yes' },
      { guestId: 'G-DEMO-001', eventId: 'reception', attendance: 'yes' },

      { guestId: 'G-DEMO-002', eventId: 'jaggo', attendance: 'yes' },
      { guestId: 'G-DEMO-002', eventId: 'anand-karaj', attendance: 'yes' },
      { guestId: 'G-DEMO-002', eventId: 'reception', attendance: 'no' },

      { guestId: 'G-DEMO-003', eventId: 'jaggo', attendance: 'no' },
      { guestId: 'G-DEMO-003', eventId: 'anand-karaj', attendance: 'yes' },
      { guestId: 'G-DEMO-003', eventId: 'reception', attendance: 'yes' }
    ],

    dietary: [
      { guestId: 'G-DEMO-001', allergies: '' },
      { guestId: 'G-DEMO-002', allergies: 'Peanut allergy' },
      { guestId: 'G-DEMO-003', allergies: '' }
    ]
  };

  const submission = submitRsvp_(payload);
  console.log('SUBMISSION RESULT: ' + JSON.stringify(submission));

  if (!submission.ok) {
    throw new Error('RSVP submission failed');
  }

  console.log('PASS: RSVP submitted successfully.');
}

function testSecurityValidation() {
  const failures = [];

  function check(name, testFunction) {
    try {
      const passed = testFunction() === true;

      if (passed) {
        console.log('PASS: ' + name);
      } else {
        console.log('FAIL: ' + name);
        failures.push(name);
      }
    } catch (error) {
      console.log('FAIL: ' + name + ' — ' + error.message);
      failures.push(name);
    }
  }

  function getOliverTestSession_() {
    const lookup = lookupHousehold_({
      fullName: 'Oliver Patel',
      code: 'SAMPLE-82'
    });

    if (!lookup.ok || !lookup.sessionToken) {
      throw new Error('Oliver test lookup failed');
    }

    const attendance = [];

    lookup.household.members.forEach(function (guest) {
      lookup.household.events.forEach(function (event) {
        attendance.push({
          guestId: guest.id,
          eventId: event.eventId,
          attendance: 'yes'
        });
      });
    });

    const dietary = lookup.household.members.map(function (guest) {
      return {
        guestId: guest.id,
        allergies: ''
      };
    });

    return {
      sessionToken: lookup.sessionToken,
      attendance: attendance,
      dietary: dietary
    };
  }

  // 1. Incorrect invitation code
  check('Invalid invitation code rejected', function () {
    const result = lookupHousehold_({
      fullName: 'Amelia Shah',
      code: 'WRONG-CODE'
    });

    return result.ok === false;
  });

  // 2. Correct code, but incorrect household name
  check('Incorrect household name rejected', function () {
    const result = lookupHousehold_({
      fullName: 'Oliver Patel',
      code: 'DEMO-2027'
    });

    return result.ok === false;
  });

  // 3. Oliver attempts to RSVP for an event he is not invited to
  check('Unauthorised event rejected', function () {
    const payload = getOliverTestSession_();

    payload.attendance.push({
      guestId: 'G-DEMO-004',
      eventId: 'jaggo',
      attendance: 'yes'
    });

    try {
      submitRsvp_(payload);
      return false;
    } catch (error) {
      return error.message === 'Invalid attendance payload';
    }
  });

  // 4. Missing one required attendance response
  check('Incomplete RSVP rejected', function () {
    const payload = getOliverTestSession_();

    payload.attendance.pop();

    try {
      submitRsvp_(payload);
      return false;
    } catch (error) {
      return error.message === 'Incomplete attendance payload';
    }
  });

  if (failures.length > 0) {
    throw new Error(
      'Security validation failed: ' + failures.join(', ')
    );
  }

  console.log('PASS: All security validation tests passed.');
}


function getWebAppUrlForTests_() {
  const url = PropertiesService.getScriptProperties().getProperty('WEB_APP_URL');
  if (!url) throw new Error('Set WEB_APP_URL in Script Properties before running deployed API tests.');
  return url;
}


function testDeployedApi() {
  const url = getWebAppUrlForTests_();

  // Test 1: Public health endpoint
  const health = UrlFetchApp.fetch(url, {
    method: 'get',
    muteHttpExceptions: true
  });

  console.log('HEALTH CHECK: ' + health.getResponseCode());
  console.log(health.getContentText());

  // Test 2: Public household lookup endpoint
  const lookup = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'text/plain',
    payload: JSON.stringify({
      action: 'lookup',
      fullName: 'Amelia Shah',
      code: 'DEMO-2027'
    }),
    muteHttpExceptions: true
  });

  console.log('LOOKUP HTTP STATUS: ' + lookup.getResponseCode());
  console.log('LOOKUP RESPONSE: ' + lookup.getContentText());
}

function testDoPostHandler() {
  const event = {
    postData: {
      contents: JSON.stringify({
        action: 'lookup',
        fullName: 'Amelia Shah',
        code: 'DEMO-2027'
      })
    }
  };

  const result = doPost(event);
  console.log('HANDLER RESPONSE: ' + result.getContent());
}

function testLookupRateLimit() {
  const testId = Utilities.getUuid();

  const credentials = {
    codeHash: 'lookup-rate-code-' + testId,
    key: 'lookup-rate-pair-' + testId
  };

  // The first eight attempts should be allowed.
  for (let i = 1; i <= 8; i++) {
    throttle_(credentials);
    console.log('Attempt ' + i + ': allowed');
  }

  // The ninth attempt should be blocked.
  try {
    throttle_(credentials);
    throw new Error('FAIL: Ninth lookup attempt was allowed');
  } catch (error) {
    if (error.message !== 'Too many attempts') {
      throw error;
    }

    console.log('Attempt 9: blocked — ' + error.message);
  }

  console.log('PASS: Lookup rate limit is working.');
}


function testClosedRsvpSubmission() {
  const settingsSheet = getSpreadsheet_().getSheetByName(SHEETS.settings);
  const settings = getRows_(SHEETS.settings);
  const enabledRow = settings.findIndex(function (row) {
    return row.key === 'RSVP_ENABLED';
  });

  if (enabledRow === -1) {
    throw new Error('RSVP_ENABLED setting not found');
  }

  const settingRowNumber = enabledRow + 2;
  const originalValue = settings[enabledRow].value;

  try {
    // Authenticate Amelia while RSVPs are open.
    const lookup = lookupHousehold_({
      fullName: 'Amelia Shah',
      code: 'DEMO-2027'
    });

    if (!lookup.ok || !lookup.sessionToken) {
      throw new Error('Could not create a valid test session');
    }

    // Disable RSVPs.
    settingsSheet.getRange(settingRowNumber, 2).setValue('FALSE');
    SpreadsheetApp.flush();

    // Build a valid submission using the existing session.
    const attendance = [];
    const dietary = [];

    lookup.household.members.forEach(function (member) {
      lookup.household.events.forEach(function (event) {
        attendance.push({
          guestId: member.id,
          eventId: event.eventId,
          attendance: 'yes'
        });
      });

      dietary.push({
        guestId: member.id,
        allergies: ''
      });
    });

    const result = submitRsvp_({
      sessionToken: lookup.sessionToken,
      attendance: attendance,
      dietary: dietary
    });

    if (result.ok !== false ||
        result.error !== 'Online RSVPs have closed. Please contact the wedding hosts.') {
      throw new Error('FAIL: Expected closed RSVP rejection, received: ' +
        JSON.stringify(result));
    }

    Logger.log('PASS: Existing session was rejected while RSVPs were closed.');

  } finally {
    settingsSheet.getRange(settingRowNumber, 2).setValue(originalValue);
    SpreadsheetApp.flush();
    Logger.log('RSVP_ENABLED restored to: ' + originalValue);
  }
}
function testMissingDietary() {
  const lookup = lookupHousehold_({
    fullName: 'Amelia Shah',
    code: 'DEMO-2027'
  });

  if (!lookup.ok || !lookup.sessionToken) {
    throw new Error('Test lookup failed');
  }

  const attendance = [];

  lookup.household.members.forEach(function (guest) {
    lookup.household.events.forEach(function (event) {
      attendance.push({
        guestId: guest.id,
        eventId: event.eventId,
        attendance: 'yes'
      });
    });
  });

  // Deliberately omit the final guest's dietary entry.
  const dietary = lookup.household.members.slice(0, -1).map(function (guest) {
    return {
      guestId: guest.id,
      allergies: ''
    };
  });

  const payload = {
    sessionToken: lookup.sessionToken,
    attendance: attendance,
    dietary: dietary
  };

  try {
    const result = submitRsvp_(payload);

    if (result.ok === false) {
      throw new Error('Unexpected response: ' + JSON.stringify(result));
    }

    throw new Error('FAIL: Incomplete dietary submission was accepted.');

  } catch (error) {
    if (error.message === 'Incomplete dietary payload') {
      Logger.log('PASS: Incomplete dietary submission was rejected.');
      return;
    }

    throw error;
  }
}

function testExpiredSession() {
  const lookup = lookupHousehold_({
    fullName: 'Amelia Shah',
    code: 'DEMO-2027'
  });

  if (!lookup.ok || !lookup.sessionToken) {
    throw new Error('Test lookup failed');
  }

  const cache = CacheService.getScriptCache();
  const cacheKey = 'session:' + hashCode_(lookup.sessionToken);
  const storedSession = cache.get(cacheKey);

  if (!storedSession) {
    throw new Error('Test session was not found in cache');
  }

  const session = JSON.parse(storedSession);
  session.expiresAt = Date.now() - 1000;

  cache.put(cacheKey, JSON.stringify(session), 1800);

  try {
    getSession_(lookup.sessionToken);
    throw new Error('FAIL: Expired session was accepted.');
  } catch (error) {
    if (error.message === 'Invalid or expired session') {
      console.log('PASS: Expired session was rejected.');
      return;
    }

    throw error;
  }
}

function testDeployedSubmit() {
  const url = getWebAppUrlForTests_();

  // First, authenticate through the deployed lookup endpoint.
  const lookupResponse = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'text/plain',
    payload: JSON.stringify({
      action: 'lookup',
      fullName: 'Amelia Shah',
      code: 'DEMO-2027'
    }),
    muteHttpExceptions: true
  });

  const lookup = JSON.parse(lookupResponse.getContentText());

  if (
    lookupResponse.getResponseCode() !== 200 ||
    !lookup.ok ||
    !lookup.sessionToken
  ) {
    throw new Error('Deployed lookup failed or did not return a session token.');
  }

  // Preserve the current demo responses.
  const attendance = [];

  lookup.household.members.forEach(function (guest) {
    lookup.household.events.forEach(function (event) {
      const key = guest.id + ':' + event.eventId;

      attendance.push({
        guestId: guest.id,
        eventId: event.eventId,
        attendance: lookup.responses.attendance[key] || 'no'
      });
    });
  });

  const dietary = lookup.household.members.map(function (guest) {
    return {
      guestId: guest.id,
      allergies: lookup.responses.dietary[guest.id] || ''
    };
  });

  // Submit using the session token returned by the deployed lookup.
  const submitResponse = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'text/plain',
    payload: JSON.stringify({
      action: 'submit',
      sessionToken: lookup.sessionToken,
      attendance: attendance,
      dietary: dietary
    }),
    muteHttpExceptions: true
  });

  console.log('SUBMIT HTTP STATUS: ' + submitResponse.getResponseCode());
  console.log('SUBMIT RESPONSE: ' + submitResponse.getContentText());

  const result = JSON.parse(submitResponse.getContentText());

  if (submitResponse.getResponseCode() !== 200 || !result.ok) {
    throw new Error('Deployed RSVP submission failed.');
  }

  console.log('PASS: Deployed RSVP submission successful.');
}

function testRsvpConfigurationValidation() {
  const sheet = getSpreadsheet_().getSheetByName(SHEETS.settings);
  const rows = getRows_(SHEETS.settings);
  const enabledIndex = rows.findIndex(function (row) { return row.key === 'RSVP_ENABLED'; });
  const deadlineIndex = rows.findIndex(function (row) { return row.key === 'RSVP_DEADLINE'; });

  if (enabledIndex === -1 || deadlineIndex === -1) {
    throw new Error('Required RSVP settings are missing from the test workbook.');
  }

  const enabledRow = enabledIndex + 2;
  const deadlineRow = deadlineIndex + 2;
  const deadlineCell = sheet.getRange(deadlineRow, 2);
  const originalEnabled = rows[enabledIndex].value;
  const originalDeadline = rows[deadlineIndex].value;
  const originalDeadlineFormat = deadlineCell.getNumberFormat();
  const failures = [];

  function expectClosed(label, enabled, deadline, storeAsText) {
    sheet.getRange(enabledRow, 2).setValue(enabled);
    if (storeAsText) deadlineCell.setNumberFormat('@');
    deadlineCell.setValue(deadline);
    SpreadsheetApp.flush();

    if (isRsvpOpen_() !== false) failures.push(label);
    else console.log('PASS: ' + label);
  }

  try {
    expectClosed('RSVP disabled', 'FALSE', '2027-09-01');
    expectClosed('RSVP enabled setting must be explicit TRUE', 'YES', '2027-09-01');
    expectClosed('Blank RSVP enabled setting fails closed', '', '2027-09-01');
    expectClosed('Invalid calendar date fails closed', 'TRUE', '2027-02-30', true);
    expectClosed('Incorrect date format fails closed', 'TRUE', '01/09/2027', true);
    expectClosed('Blank deadline fails closed', 'TRUE', '', true);
  } finally {
    sheet.getRange(enabledRow, 2).setValue(originalEnabled);
    deadlineCell.setNumberFormat(originalDeadlineFormat);
    deadlineCell.setValue(originalDeadline);
    SpreadsheetApp.flush();
    console.log('Original RSVP settings restored.');
  }

  if (failures.length) {
    throw new Error('RSVP configuration tests failed: ' + failures.join(', '));
  }

  if (!isRsvpOpen_()) {
    throw new Error('RSVP configuration did not return to its original open state.');
  }

  console.log('PASS: RSVP configuration validation tests passed.');
}

function testDoPostRequestValidation() {
  const genericError = 'Unable to process this request. Please try again.';

  function expectRejected(label, contents) {
    const event = contents === undefined
      ? {}
      : { postData: { contents: contents } };

    const response = JSON.parse(doPost(event).getContent());

    if (response.ok === false && response.error === genericError) {
      console.log('PASS: ' + label);
    } else {
      throw new Error('FAIL: ' + label);
    }
  }

  expectRejected('Missing request body', undefined);
  expectRejected('Empty request body', '');
  expectRejected('Malformed JSON', '{invalid json');
  expectRejected('JSON null rejected', 'null');
  expectRejected('JSON array rejected', '[]');
  expectRejected('JSON string rejected', '"lookup"');
  expectRejected('JSON number rejected', '123');
  expectRejected('Oversized request rejected', ' '.repeat(50 * 1024 + 1));

  console.log('PASS: All doPost request validation tests passed.');
}
