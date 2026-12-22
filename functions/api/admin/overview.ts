import { createRemoteJWKSet, jwtVerify } from 'jose';

interface Env {
  RSVP_API_URL: string;
  RSVP_ADMIN_API_SECRET: string;
  CF_ACCESS_TEAM_DOMAIN: string;
  CF_ACCESS_AUD: string;
  ADMIN_EMAILS?: string;
  LOCAL_ADMIN_MOCK_MODE?: string;
  RSVP_API_URL?: string;
  RSVP_ADMIN_API_SECRET?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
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
        expectedResponses: 16,
        submittedResponses: 7,
        outstandingResponses: 9,
        rsvpEnabled: true,
        deadline: '2027-09-01',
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
