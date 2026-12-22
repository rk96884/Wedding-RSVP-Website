import { createRemoteJWKSet, jwtVerify } from 'jose';

interface Env {
  RSVP_API_URL?: string;
  RSVP_ADMIN_API_SECRET?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  ADMIN_EMAILS?: string;
  LOCAL_ADMIN_MOCK_MODE?: string;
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
    const hostname = new URL(request.url).hostname;
    if (env.LOCAL_ADMIN_MOCK_MODE === 'true' && (hostname === 'localhost' || hostname === '127.0.0.1')) {
      return json({ ok: false, error: 'Household editing is disabled in local sample-data mode. No workbook has been changed.' }, 409);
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
    if (!email || !allowedEmails.includes(email)) return json({ ok: false, error: 'You are not authorised to edit households.' }, 403);

    const body = await request.json() as {
      householdId?: string;
      guestListSide?: 'bride' | 'groom';
      members?: Array<{ guestId?: string; fullName?: string }>;
      eventIds?: string[];
    };
    if (!body || typeof body.householdId !== 'string' || !Array.isArray(body.members) || !Array.isArray(body.eventIds)) {
      return json({ ok: false, error: 'Invalid household update request.' }, 400);
    }

    const backendResponse = await fetch(env.RSVP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'adminUpdateHousehold',
        adminSecret: env.RSVP_ADMIN_API_SECRET,
        householdId: body.householdId,
        guestListSide: body.guestListSide,
        members: body.members,
        eventIds: body.eventIds,
      }),
    });
    if (!backendResponse.ok) return json({ ok: false, error: 'Unable to save household changes.' }, 502);

    const result = await backendResponse.json() as { ok?: boolean; error?: string; households?: unknown[] };
    if (!result.ok) return json({ ok: false, error: result.error || 'Unable to save household changes.' }, 400);
    return json({ ok: true, households: result.households });
  } catch {
    return json({ ok: false, error: 'Admin authentication or household update failed.' }, 401);
  }
}
