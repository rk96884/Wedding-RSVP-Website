import { createRemoteJWKSet, jwtVerify } from 'jose';

interface Env {
  RSVP_API_URL?: string;
  RSVP_ADMIN_API_SECRET?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  ADMIN_EMAILS?: string;
  LOCAL_ADMIN_MOCK_MODE?: string;
}
interface Overview {
  households: number;
  brideHouseholds: number;
  groomHouseholds: number;
  guests: number;
  activeEvents: number;
  expectedResponses: number;
  submittedResponses: number;
  outstandingResponses: number;
  rsvpEnabled: boolean;
  deadline: string;
  eventOverview: Array<{ eventId: string; guestListSide: 'bride' | 'groom'; name: string; date: string; invitedHouseholds: number; invitedGuests: number; submittedResponses: number; outstandingResponses: number; attending: number; notAttending: number }>;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff',
    },
  });

export async function onRequestPost({ request, env }: { request: Request; env: Env }): Promise<Response> {
  try {
    // Explicit local preview only: enabled via an uncommitted .dev.vars file,
    // and restricted to localhost. It never contacts the guest workbook.
    const hostname = new URL(request.url).hostname;
    if (env.LOCAL_ADMIN_MOCK_MODE === 'true' && (hostname === 'localhost' || hostname === '127.0.0.1')) {
      const overview: Overview = {
        households: 3,
        brideHouseholds: 2,
        groomHouseholds: 1,
        guests: 6,
        activeEvents: 5,
        expectedResponses: 17,
        submittedResponses: 7,
        outstandingResponses: 10,
        rsvpEnabled: true,
        deadline: '2027-09-01',
        eventOverview: [
          { eventId: 'jaggo', guestListSide: 'bride', name: "Riya's Jaggo", date: '2027-10-16', invitedHouseholds: 1, invitedGuests: 3, submittedResponses: 2, outstandingResponses: 1, attending: 2, notAttending: 0 },
          { eventId: 'anand-karaj', guestListSide: 'bride', name: 'Anand Karaj', date: '2027-10-22', invitedHouseholds: 2, invitedGuests: 5, submittedResponses: 3, outstandingResponses: 2, attending: 3, notAttending: 0 },
          { eventId: 'reception', guestListSide: 'bride', name: 'Wedding Reception', date: '2027-10-23', invitedHouseholds: 2, invitedGuests: 5, submittedResponses: 1, outstandingResponses: 4, attending: 1, notAttending: 0 },
          { eventId: 'guvraj-mehndi', guestListSide: 'groom', name: "Guvraj's Mehndi", date: '2027-10-20', invitedHouseholds: 1, invitedGuests: 2, submittedResponses: 1, outstandingResponses: 1, attending: 1, notAttending: 0 },
          { eventId: 'guvraj-sangeet', guestListSide: 'groom', name: "Guvraj's Sangeet", date: '2027-10-21', invitedHouseholds: 1, invitedGuests: 2, submittedResponses: 0, outstandingResponses: 2, attending: 0, notAttending: 0 },
          { eventId: 'reception', guestListSide: 'groom', name: 'Wedding Reception', date: '2027-10-23', invitedHouseholds: 1, invitedGuests: 2, submittedResponses: 1, outstandingResponses: 1, attending: 1, notAttending: 0 },
        ],,
      };
      return json({ ok: true, mock: true, overview });
    }

    if (
      !env.RSVP_API_URL ||
      !env.RSVP_ADMIN_API_SECRET ||
      !env.CF_ACCESS_TEAM_DOMAIN ||
      !env.CF_ACCESS_AUD ||
      !env.ADMIN_EMAILS
    ) {
      return json({ ok: false, error: 'Admin service is not configured.' }, 503);
    }

    const assertion = request.headers.get('Cf-Access-Jwt-Assertion');
    if (!assertion) return json({ ok: false, error: 'Unauthorised.' }, 401);

    const issuer = env.CF_ACCESS_TEAM_DOMAIN.replace(/\/$/, '');
    const jwks = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer));
    const { payload } = await jwtVerify(assertion, jwks, {
      issuer,
      audience: env.CF_ACCESS_AUD,
    });

    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const allowedEmails = (env.ADMIN_EMAILS || '').split(',').map((value) => value.trim().toLowerCase()).filter(Boolean);
    if (!email || !allowedEmails.includes(email)) {
      return json({ ok: false, error: 'You are not authorised to access the admin dashboard.' }, 403);
    }

    const backendResponse = await fetch(env.RSVP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'adminOverview',
        adminSecret: env.RSVP_ADMIN_API_SECRET,
      }),
    });

    if (!backendResponse.ok) {
      return json({ ok: false, error: 'Unable to retrieve the admin overview.' }, 502);
    }

    const result = await backendResponse.json() as {
      ok?: boolean;
      error?: string;
      overview?: Overview;
    };

    if (!result.ok || !result.overview) {
      return json({ ok: false, error: 'Unable to retrieve the admin overview.' }, 502);
    }

    return json({ ok: true, overview: result.overview });
  } catch {
    return json({ ok: false, error: 'Admin authentication or service request failed.' }, 401);
  }
}
