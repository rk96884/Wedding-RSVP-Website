# Riya & Guvraj Wedding Website

A bespoke, mobile-first wedding website for the October 2027 celebrations, with household-specific invitations and an RSVP journey backed by a private Google Sheets workbook.

## Getting started

```bash
npm install
npm run dev
```

Create and preview a production build:

```bash
npm run build
npm run preview
```

## Frontend configuration

The frontend calls the Google Apps Script web app through `src/services/rsvpApi.ts`.

Create a root-level `.env.local` file:

```env
VITE_RSVP_API_URL=YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL
```

Keep the deployment URL in local environment configuration. Do not commit `.env.local`, spreadsheet IDs, deployment URLs, guest data or invitation codes. The repository should contain only fictional demo data.

## Current implementation

- React, TypeScript and Vite.
- Responsive ivory, cream and champagne-gold visual design.
- Invitation-first entry using a household member's full name and household reference code.
- Household-specific homepage, event navigation and event detail pages.
- Event navigation and RSVP event lists are generated from the verified household's active invitations returned by the backend.
- Configurable event identifiers support bride-only, groom-only and shared events. The shared Wedding Reception is displayed last in navigation and on the RSVP form.
- Per-person, per-event attendance choices and per-person allergy/dietary notes.
- Existing attendance and dietary responses are retrieved and pre-filled.
- RSVP submissions are saved through the authenticated backend session.
- The RSVP deadline is returned by the backend and displayed by the frontend.
- The frontend does not store the session token in local storage.

## Fictional test households

Use these only with the separate private test workbook:

| Full name | Household code | Guest list | Events |
| --- | --- | --- | --- |
| Amelia Shah | `DEMO-2027` | Bride | Riya's Jaggo, Anand Karaj, Wedding Reception |
| Oliver Patel | `SAMPLE-82` | Groom | Guvraj's Mehndi, Guvraj's Sangeet, Wedding Reception |
| Priya Singh | `TEST-4491` | Bride | Anand Karaj |

These records and codes are fictional. Do not use them as real invitation credentials or copy them into a live guest list.

## Wedding event content

The initial detailed event pages include:

- **Jaggo:** Saturday 16 October 2027, 7pm onwards — Riverside Venue, 1a Bath Road, Hounslow, TW6 2AA.
- **Anand Karaj:** Friday 22 October 2027 — Gurdwara Sri Guru Singh Sabha, Guru Nanak Road, Southall, UB2 4NP. Schedule: Barat departure 9.00am; Milni & Tea 9.30am; Anand Karaj 11.00am; Guru Ka Langar 12.30pm.
- **Reception:** Saturday 23 October 2027 — Easthampstead Park, Off Peacock Lane, Bracknell, Wokingham, RG40 3DF. Drinks 5.00pm; reception 6.00pm. Dress code: Black Tie.

Additional event records can be configured in the backend. Until their venue and schedule content is added to the frontend, their pages display the event name, date and backend details, with venue/time information marked as to follow.

## Agreed RSVP requirements

- Verify a household using a unique household reference code and the full name of a member of that household.
- No email address, mobile number or SMS verification is required.
- A household representative can respond for themselves and other invited household members.
- Attendance is collected separately for each invited event and each guest.
- Every household belongs exclusively to either Riya's (bride) or Guvraj's (groom) guest list.
- Events have a host side (`bride`, `groom` or `both`); the main reception is one shared event, not duplicated between lists.
- Event invitations are assigned explicitly per household. All members of a household share the same event eligibility.
- Before verification, event names and household-specific event navigation are not shown.
- The RSVP form shows every household member against the events invited to that household.
- Collect allergy/dietary information once per person; there are no meal choices.
- Guests may revisit and amend responses until the configured RSVP deadline.
- Provisional RSVP deadline: **1 September 2027**, configurable in the backend Settings tab and subject to confirmation by the hosts.
- After the deadline, guest lookup and submissions are closed; hosts can still make administrative corrections directly.
- The final guest list, household groupings and event eligibility must be confirmed before live invitation codes are generated.

## Google Sheets backend

The Apps Script source and setup guide are in `google-apps-script/`. The backend uses a private Google Sheets workbook with tabs for:

- Households and guests
- Events and household-to-event invitations
- Attendance responses and dietary requirements
- Settings and audit history

The workbook is the master guest/RSVP data store. The spreadsheet must remain private; the public frontend communicates only with the Apps Script web app.

The backend guide documents workbook initialisation, fictional demo data, Apps Script deployment, environment configuration, API behaviour, security controls and test functions. Use a separate private test spreadsheet for development and testing.

## Security and privacy

- Household invitation codes are stored server-side as SHA-256 hashes.
- Codes should be random and non-sequential, generated only after the final household list is approved.
- Lookup uses a household member's name and code; successful lookup returns a short-lived session token used for RSVP submission.
- Session tokens are held in frontend memory only and expire after 30 minutes. Apps Script cache is best-effort and may evict a session earlier.
- Lookup and submission requests are throttled. The limiter uses Apps Script Cache and Lock services and is best-effort, not a substitute for a dedicated identity or abuse-prevention service.
- The API validates household membership, invited events, attendance completeness and dietary entries on the server.
- RSVP access fails closed if the enable flag or deadline setting is missing or invalid, or if the deadline has passed.
- The API rejects malformed/non-object JSON and request bodies larger than 50 KB.
- Generic errors are returned for invalid requests. Detailed exception information is kept in server logs.
- Treat the household code as a shared invitation credential, not strong identity verification. Anyone given the code may be able to share it.
- Keep real guest data, allergy information, codes, spreadsheet IDs and deployment URLs out of the repository.

## Planned work

1. Complete final review and end-to-end testing of both bride and groom guest journeys.
2. Confirm the final guest lists, household groupings, event details and event eligibility with the hosts.
3. Generate and distribute random household invitation codes.
4. Build private host-only admin tools and confirm the process for manual corrections.
5. Complete launch security, accessibility and operational checks before using live guest data.
