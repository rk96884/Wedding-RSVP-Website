# Riya & Guvraj Wedding Website

A bespoke, mobile-first wedding website for the October 2027 celebrations.

## Getting started

```bash
npm install
npm run dev
```

Create a production build with:

```bash
npm run build
npm run preview
```

## Current implementation

- React, TypeScript and Vite foundation.
- Responsive ivory, cream and champagne-gold visual theme.
- Invitation-code entry screen is the first screen visitors see; the website remains behind household verification.
- After verification, visitors enter a household-specific home page, with only their invited events in navigation and event pages.
- Individual event information pages and the RSVP form are available after household verification.
- Event content centralised in `src/data/events.ts`.
- RSVP guest journey prototype using clearly labelled sample households.
- Household lookup by full name plus household reference code, presented as the website entry/login screen.
- Successful verification takes the household to its personalised homepage; RSVP is then available from the navigation and event pages.
- Household-level event visibility across the homepage, navigation and RSVP journey.
- Per-person, per-event attendance choices and per-person allergy notes.

## RSVP preview data

The current RSVP screen is a frontend-only prototype. It does not connect to Google Sheets or a backend, and submissions are not transmitted or persisted. The sample households are fictional and must not be used as real invitation credentials.

Sample lookup combinations:

| Full name | Household code |
| --- | --- |
| Amelia Shah | DEMO-2027 |
| Oliver Patel | SAMPLE-82 |
| Priya Singh | TEST-4491 |

These are deliberately obvious demo values. Replace the sample data before any public launch.

## Wedding events

- **Jaggo:** Saturday 16 October 2027, 7pm onwards — Riverside Venue, 1a Bath Road, Hounslow, TW6 2AA.
- **Anand Karaj:** Friday 22 October 2027 — Gurdwara Sri Guru Singh Sabha, Guru Nanak Road, Southall, UB2 4NP. Schedule: Barat departure 9.00am; Milni & Tea 9.30am; Anand Karaj 11.00am; Guru Ka Langar 12.30pm.
- **Reception:** Saturday 23 October 2027 — Easthampstead Park, Off Peacock Lane, Bracknell, Wokingham, RG40 3DF. Drinks 5.00pm; reception 6.00pm. Dress code: Black Tie.

## Agreed RSVP requirements

- Verify a household using a unique, random household reference code and the full name of a member of that household.
- No email address, mobile number or SMS verification is required.
- A household representative can respond for themselves and other invited household members.
- Attendance is collected separately for each invited event and each guest.
- Every household belongs exclusively to either Riya's (bride) or Guvraj's (groom) guest list.
- Events have a host side (`bride`, `groom` or `both`); the main reception is one shared event, not duplicated between lists.
- Event invitations are assigned explicitly per household, so households on either side can be invited to shared events while only seeing their own invited events.
- Event invitations are stored at household level because all members of a household share the same event eligibility.
- Before a household is verified, no individual event names, event cards or event navigation links are shown.
- After verification, the homepage, navigation and event pages show only the events invited to that household. Non-invited event pages are not reachable through the site's navigation.
- The RSVP form shows every household member against the same household-invited events.
- Collect allergy/dietary information once per person; no meal choices.
- Guests may revisit and amend responses until the RSVP deadline.
- Provisional RSVP deadline: **1 September 2027**. Keep configurable and confirm with the hosts.
- After the deadline, guest edits are closed; hosts can still make administrative corrections.
- The draft guest spreadsheet is not authoritative. Household boundaries and the final guest list must be confirmed before generating codes.

## Planned architecture

- **Frontend:** React + TypeScript + Vite.
- **Hosting:** Cloudflare Pages.
- **Guest register:** Private Google Sheets workbook.
- **Backend integration:** Google Apps Script web app. The spreadsheet must never be exposed to the public frontend.
- **Admin:** Private host-only management and reporting.

## Security and privacy

- Store household codes privately; preferably store a server-side SHA-256 hash rather than the plain code.
- Generate random, non-sequential codes only after the final household list is approved.
- Never expose the guest list or allow arbitrary name/code enumeration.
- Use generic lookup errors, request throttling and server-side validation.
- Treat the code as a shared invitation credential, not strong identity verification. Anyone given the code may be able to share it.
- Keep allergy information and all privileged spreadsheet operations server-side.
- The frontend prototype currently performs matching against local sample data only; this must be replaced by the secured backend before launch.

## Google Sheets backend (test foundation)

The initial Google Apps Script API and workbook setup instructions are in `google-apps-script/`. It creates private tabs for households, guests, configurable events, household-to-event invitations, attendance, dietary requirements, settings and audit history. It supports separate bride and groom guest lists and shared events. It includes fictional seed records and server-side validation. The React frontend is not connected to this API yet; that is the next implementation stage.

Use a separate private test spreadsheet and follow [the backend setup guide](google-apps-script/README.md). Never commit real guest data, invitation codes, spreadsheet IDs or deployment URLs.

## Next implementation stages

1. Connect the React frontend to the Google Apps Script API and persist returning guests' existing responses.
2. Test the API in a private test spreadsheet using fictional households.
3. Finalise both guest lists, household groupings and event eligibility, then generate random invitation codes.
5. Build host-only admin tools and confirm the operational process for manual corrections.
6. Test security, accessibility and the complete RSVP journey before launch.
