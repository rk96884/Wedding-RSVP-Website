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
- Home page and individual event information pages.
- Event content centralised in `src/data/events.ts`.
- RSVP introduction page (guest lookup and submission are planned next).

## Wedding events

- **Jaggo:** Saturday 16 October 2027, 7pm onwards — Riverside Venue, 1a Bath Road, Hounslow, TW6 2AA.
- **Anand Karaj:** Friday 22 October 2027 — Gurdwara Sri Guru Singh Sabha, Guru Nanak Road, Southall, UB2 4NP. Schedule: Barat departure 9.00am; Milni & Tea 9.30am; Anand Karaj 11.00am; Guru Ka Langar 12.30pm.
- **Reception:** Saturday 23 October 2027 — Easthampstead Park, Off Peacock Lane, Bracknell, Wokingham, RG40 3DF. Drinks 5.00pm; reception 6.00pm. Dress code: Black Tie.

## Agreed RSVP requirements

- Guests are matched against the private guest register using name and mobile number (no SMS verification).
- A guest can respond for themselves or for invited members of their household.
- Attendance is collected separately for each event, and only invited events are shown.
- No meal choices; collect allergy information only.
- Guests may amend their responses until the RSVP deadline.
- Provisional RSVP deadline: **1 September 2027**. This must remain configurable and be confirmed by the hosts.
- After the deadline, guest edits are closed; hosts can still make administrative corrections.

## Planned architecture

- **Frontend:** React + TypeScript + Vite.
- **Hosting:** Cloudflare Pages.
- **Guest register:** Google Sheets.
- **Backend integration:** Google Apps Script web app. The spreadsheet must never be exposed to the public frontend.
- **Admin:** Private host-only management and reporting.

## Important security note

Name and mobile matching is a lightweight lookup, not strong identity authentication. The backend must not return guest-list search results or reveal whether arbitrary names/numbers exist. Apply request throttling, return only the matched invitation, and keep all spreadsheet credentials and privileged operations server-side. Consider the privacy implications of storing guest mobile numbers and allergy information, and restrict host access accordingly.

## Content to confirm

- The hosts must confirm the provisional RSVP deadline.
- Confirm event-specific invitation eligibility for every household.
- Confirm whether the supplied venue/address wording needs any corrections before launch.
- Add approved wedding photography and the supplied GR logo asset when available.