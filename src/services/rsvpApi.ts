const API_URL = import.meta.env.VITE_RSVP_API_URL;

export type RsvpAttendance = 'yes' | 'no';

export type RsvpEvent = {
  eventId: string;
  name: string;
  date: string;
  hostSide: 'bride' | 'groom' | 'both';
  details: string;
  active: boolean;
};

export type RsvpGuest = {
  id: string;
  name: string;
};

export type HouseholdLookup = {
  householdId: string;
  guestListSide: 'bride' | 'groom';
  registrant: string;
  members: RsvpGuest[];
  invitedEvents: string[];
  events: RsvpEvent[];
};

export type HouseholdResponses = {
  attendance: Record<string, RsvpAttendance>;
  dietary: Record<string, string>;
};

export type LookupSuccess = {
  ok: true;
  sessionToken: string;
  household: HouseholdLookup;
  responses: HouseholdResponses;
  rsvpOpen: boolean;
  deadline: string;
};

export type ApiFailure = {
  ok: false;
  error: string;
};

export type AttendanceSubmission = {
  guestId: string;
  eventId: string;
  attendance: RsvpAttendance;
};

export type DietarySubmission = {
  guestId: string;
  allergies: string;
};

export class RsvpApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RsvpApiError';
  }
}

function getApiUrl(): string {
  if (!API_URL) {
    throw new RsvpApiError('The RSVP service is not configured. Please contact the wedding hosts.');
  }

  return API_URL;
}

async function post<T>(payload: Record<string, unknown>): Promise<T> {
  const apiUrl = getApiUrl();
  let response: Response;

  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new RsvpApiError('We could not connect to the RSVP service. Please try again.');
  }

  let result: T | ApiFailure;

  try {
    result = await response.json() as T | ApiFailure;
  } catch {
    throw new RsvpApiError('The RSVP service returned an unexpected response. Please try again.');
  }

  if (!response.ok) {
    throw new RsvpApiError('We could not complete your request. Please try again.');
  }

  if (typeof result === 'object' && result !== null && 'ok' in result && result.ok === false) {
    throw new RsvpApiError(result.error || 'We could not complete your request. Please try again.');
  }

  return result as T;
}

export async function lookupHousehold(fullName: string, code: string): Promise<LookupSuccess> {
  const result = await post<LookupSuccess>({
    action: 'lookup',
    fullName: fullName.trim(),
    code: code.trim().toUpperCase(),
  });

  if (!result.sessionToken || !result.household || !Array.isArray(result.household.members)) {
    throw new RsvpApiError('The RSVP service returned incomplete household details. Please try again.');
  }

  return result;
}

export async function submitHouseholdRsvp(
  sessionToken: string,
  attendance: AttendanceSubmission[],
  dietary: DietarySubmission[],
): Promise<{ ok: true; message: string }> {
  return post<{ ok: true; message: string }>({
    action: 'submit',
    sessionToken,
    attendance,
    dietary,
  });
}
