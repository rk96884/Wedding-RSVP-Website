import { createRemoteJWKSet, jwtVerify } from 'jose';

interface Env {
  RSVP_API_URL?: string;
  RSVP_ADMIN_API_SECRET?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  ADMIN_EMAILS?: string;
  LOCAL_ADMIN_MOCK_MODE?: string;
}

type Household = {
  householdId: string;
  guestListSide: 'bride' | 'groom';
  members: Array<{ guestId: string; fullName: string }>;
  invitedEvents: Array<{ eventId: string; name: string; date: string }>;
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff',
    },
  });

export async function onRequestGet({ request, env }: { request: Request; env: Env }): Promise<Response> {
  try {
    const hostname = new URL(request.url).hostname;
    if (env.LOCAL_ADMIN_MOCK_MODE === 'true' && (hostname === 'localhost' || hostname === '127.0.0.1')) {
      const households: Household[] = [
        { householdId: 'HH-DEMO-001', guestListSide: 'bride', members: [{ guestId: 'G-DEMO-001', fullName: 'Amelia Shah' }, { guestId: 'G-DEMO-002', fullName: 'Dev Shah' }, { guestId: 'G-DEMO-003', fullName: 'Mira Shah' }], invitedEvents: [{ eventId: 'jaggo', name: "Riya's Jaggo", date: '2027-10-16', hostSide: 'bride' }, { eventId: 'anand-karaj', name: 'Anand Karaj', date: '2027-10-22', hostSide: 'both' }, { eventId: 'reception', name: 'Wedding Reception', date: '2027-10-23', hostSide: 'both' }] },
        { householdId: 'HH-DEMO-002', guestListSide: 'groom', members: [{ guestId: 'G-DEMO-004', fullName: 'Oliver Patel' }, { guestId: 'G-DEMO-005', fullName: 'Sofia Patel' }], invitedEvents: [{ eventId: 'guvraj-mehndi', name: "Guvraj's Mehndi", date: '2027-10-20', hostSide: 'groom' }, { eventId: 'guvraj-sangeet', name: "Guvraj's Sangeet", date: '2027-10-21', hostSide: 'groom' }, { eventId: 'reception', name: 'Wedding Reception', date: '2027-10-23', hostSide: 'both' }] },
        { householdId: 'HH-DEMO-003', guestListSide: 'bride', members: [{ guestId: 'G-DEMO-006', fullName: 'Priya Singh' }, { guestId: 'G-DEMO-007', fullName: 'Arjun Singh' }], invitedEvents: [{ eventId: 'anand-karaj', name: 'Anand Karaj', date: '2027-10-22', hostSide: 'both' }] },
      ];
      const activeEvents = [
        { eventId: 'jaggo', name: "Riya's Jaggo", date: '2027-10-16', hostSide: 'bride' },
        { eventId: 'anand-karaj', name: 'Anand Karaj', date: '2027-10-22', hostSide: 'both' },
        { eventId: 'reception', name: 'Wedding Reception', date: '2027-10-23', hostSide: 'both' },
        { eventId: 'guvraj-mehndi', name: "Guvraj's Mehndi", date: '2027-10-20', hostSide: 'groom' },
        { eventId: 'guvraj-sangeet', name: "Guvraj's Sangeet", date: '2027-10-21', hostSide: 'groom' },
      ];
      return json({ ok: true, mock: true, households, activeEvents });
    }

    if (!env.RSVP_API_URL || !env.RSVP_ADMIN_API_SECRET || !env.CF_ACCESS_TEAM_DOMAIN || !env.CF_ACCESS_AUD || !env.ADMIN_EMAILS) {
      return json({ ok: false, error: 'Admin service is not configured.' }, 503);
    }

    const assertion = request.headers.get('Cf-Access-Jwt-Assertion');
    if (!assertion) return json({ ok: false, error: 'Unauthorised.' }, 401);

    const issuer = env.CF_ACCESS_TEAM_DOMAIN.replace(/\/$/, '');
    const jwks = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer));
    const { payload } = await jwtVerify(assertion, jwks, { issuer, audience: env.CF_ACCESS_AUD });
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const allowedEmails = env.ADMIN_EMAILS.split(',').map((value) => value.trim().toLowerCase()).filter(Boolean);
    if (!email || !allowedEmails.includes(email)) return json({ ok: false, error: 'You are not authorised to access the admin dashboard.' }, 403);

    const backendResponse = await fetch(env.RSVP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'adminHouseholds', adminSecret: env.RSVP_ADMIN_API_SECRET }),
    });
    if (!backendResponse.ok) return json({ ok: false, error: 'Unable to retrieve households.' }, 502);

    const result = await backendResponse.json() as { ok?: boolean; households?: Household[]; activeEvents?: Array<{ eventId: string; name: string; date: string; hostSide: 'bride' | 'groom' | 'both' }> };
    if (!result.ok || !Array.isArray(result.households)) return json({ ok: false, error: 'Unable to retrieve households.' }, 502);
    return json({ ok: true, households: result.households, activeEvents: result.activeEvents || [] });
  } catch {
    return json({ ok: false, error: 'Admin authentication or service request failed.' }, 401);
  }
}
