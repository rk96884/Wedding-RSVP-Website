# Google Sheets RSVP backend (test phase)

This folder contains the Google Apps Script API used by the React wedding RSVP website.

## Important

- Use a **separate, private test spreadsheet** while working with fictional data.
- Do not add real guest details, household codes, allergy information, spreadsheet IDs, session tokens or deployment URLs to GitHub.
- The website calls the Apps Script web app. It must never connect directly to the spreadsheet.
- The current React frontend is integrated with this API. Keep using fictional test records until the final guest list and household groupings are approved.
- The Apps Script project should be bound to the private test spreadsheet and deployed to execute as the deploying account.

## 1. Create the test spreadsheet

1. Create a new Google Sheet in the wedding hosts' Google account.
2. Name it something like `Riya & Guvraj RSVP – TEST`.
3. Open **Extensions → Apps Script**.
4. Replace the editor's starter code with the contents of `Code.gs` in this folder.
5. In **Project Settings**, enable showing the `appsscript.json` manifest and replace it with the manifest in this folder if required.
6. Save the project.

The manifest uses the `Europe/London` time zone, the V8 runtime, and an anonymous web-app endpoint. The script runs as the deploying account; the spreadsheet itself should remain private.

## 2. Initialise the workbook

In the Apps Script editor, select and run `setupWorkbook`. Approve the Google Sheets permissions. This creates the following tabs and stores the spreadsheet ID in the script's private Script Properties:

| Tab | Purpose |
| --- | --- |
| Households | Household side (bride/groom), invitation-code hash, registering guest and active status |
| Guests | Household members and their names |
| Events | Configurable event catalogue, date, host side (bride/groom/both) and details |
| HouseholdEvents | Explicit event invitations for each household |
| Responses | Yes/no attendance for each guest and invited event |
| Dietary | Allergy and dietary notes once per guest |
| Settings | RSVP deadline and master RSVP enabled switch |
| AuditLog | Lookup and submission activity |

Then select and run `seedDemoData`. It refuses to seed if the main data tabs already contain records.

### Fictional test logins

| Full name | Household code | Invited events |
| --- | --- | --- |
| Amelia Shah | `DEMO-2027` | Bride's list: Jaggo, Anand Karaj, Reception |
| Oliver Patel | `SAMPLE-82` | Groom's list: Reception, Guvraj's Mehndi, Guvraj's Sangeet |
| Priya Singh | `TEST-4491` | Bride's list: Anand Karaj |

These predictable codes are for the isolated test spreadsheet only. Real invitation codes must be randomly generated once the final household list is approved.

## 3. Configure and deploy the API

1. In Apps Script, choose **Deploy → New deployment**.
2. Select **Web app**.
3. Set **Execute as** to the deploying account.
4. Set access to **Anyone** so invited guests can use the public website without signing into Google.
5. Deploy and copy the Web app URL.
6. Add the URL to the local frontend environment file as `VITE_RSVP_API_URL`. Do not commit `.env.local` or the deployment URL to GitHub.
7. Keep the spreadsheet private. Do not put its ID or Google credentials in the frontend.

For later Apps Script changes, use **Deploy → Manage deployments → Edit → New version → Deploy** so the existing web-app deployment serves the updated code. The frontend's API URL normally remains unchanged when updating that deployment.

### API actions

- `GET`: health check only.
- `POST action=lookup`: verifies the supplied household member name and invitation code. On success, returns a short-lived session token, that household's active members, explicitly invited active events, and saved attendance/dietary responses.
- `POST action=submit`: accepts the session token and the complete attendance and dietary response for the household. The server validates the session, household membership, event eligibility, required answers and dietary entries before saving.

Send POST requests with `Content-Type: text/plain;charset=utf-8` and a JSON body. This avoids a browser CORS preflight. The endpoint rejects missing or empty bodies, malformed JSON, JSON values other than an object, and request bodies larger than 50 KB. These invalid requests receive the same generic error response; malformed client JSON is not logged as a server exception. The frontend has been tested in the browser against the deployed test API for household lookup, saved-response display and RSVP submission.

### Local frontend configuration

Create a local `.env.local` file in the repository root:

```env
VITE_RSVP_API_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
```

Replace the placeholder with the deployed Web app URL. Do not commit this file. Restart the Vite development server after changing environment variables.

The Apps Script test helpers `testDeployedApi` and `testDeployedSubmit` read the deployment URL from the Script Property `WEB_APP_URL`. Set that property privately in **Apps Script → Project Settings → Script Properties** before running those helpers. Do not hard-code the URL in `Code.gs`.

## 4. RSVP deadline and closure

The Events tab contains fictional event records, including a shared Reception (host side `both`) and two placeholder Guvraj-only events. The HouseholdEvents tab assigns each household its own explicit invitations. A household belongs to one guest-list side only (`bride` or `groom`), while shared events such as the main Reception can be assigned to households on either side.

The Settings tab starts with:

- `RSVP_DEADLINE`: `2027-09-01` (provisional).
- `RSVP_ENABLED`: `TRUE`.

The server checks both settings on lookup and submission and fails closed if either setting is missing or invalid. `RSVP_ENABLED` must be exactly `TRUE` (case-insensitive, with surrounding whitespace ignored). `RSVP_DEADLINE` must be a real calendar date in `YYYY-MM-DD` format. Setting `RSVP_ENABLED` to `FALSE`, using an invalid/missing setting, or passing the deadline in the Europe/London time zone closes online RSVP access: guests cannot start a new lookup or submit an existing session. Hosts can still make manual corrections in the private spreadsheet.

## 5. Current security controls

- Household invitation codes are stored as SHA-256 hashes, not plaintext.
- Successful lookup creates a random bearer session token. The server stores only a hash-keyed session record in Script Cache; sessions expire after 30 minutes. Cache eviction may end a session earlier.
- Submission requires the session token; the original name and invitation code are not accepted as a substitute for a session.
- Lookup and submission attempts are rate-limited with Script Cache counters and Script Lock coordination (up to eight attempts per key in a 15-minute window). Cache-based throttling is a basic abuse control, not a guaranteed durable rate limiter.
- Lookup failures are generic.
- Household membership, active status, event eligibility, duplicate and missing attendance entries, dietary entries and deadline are validated server-side.
- Writes are protected by a script lock and response upserts are keyed by household as well as guest/event.
- The API returns only the authenticated household's information, not the guest list or spreadsheet contents.
- A household code is a shared invitation credential, not strong identity proof. Anyone who knows both the code and a household member's name may be able to access that household's RSVP.

## 6. Admin dashboard security

The initial host dashboard is served at `/admin` and reads aggregate counts through `/api/admin/overview`. It does not return guest names, invitation codes or individual dietary notes.

The Pages Function requires all of the following Cloudflare Pages Production variables/secrets: `RSVP_API_URL`, `RSVP_ADMIN_API_SECRET`, `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD` and `ADMIN_EMAILS`. Configure Cloudflare Access self-hosted applications for the exact path patterns `/admin*` and `/api/admin*`, each with an Allow policy for the approved host email addresses. Do not protect the entire `wedding-rsvp-website.pages.dev` hostname, because guests must continue to use the public RSVP website.

The Pages Function verifies the Access JWT signature, issuer and audience, then checks the email against `ADMIN_EMAILS`. It adds `ADMIN_API_SECRET` server-side when calling Apps Script. Apps Script compares this with its Script Property of the same name before returning the overview. A direct public call to the Apps Script admin action without the secret is rejected. Keep the secret high entropy and rotate it if it is exposed.

For current path-based Access behaviour, see [Cloudflare Access application paths](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/). For the Pages Function runtime, see [Cloudflare Pages Functions](https://developers.cloudflare.com/pages/functions/).

## 7. Test and launch safeguards

The backend and deployed test API have been exercised for health check, household lookup, session creation, authenticated submission, invalid credentials, invalid/expired sessions, unauthorised events, incomplete attendance and dietary submissions, rate limiting, RSVP closure, and POST request validation (missing/empty body, malformed JSON, non-object JSON and oversized body). The React frontend has also been tested against the deployed test API.

Before launch:

- Replace all fictional data with the approved guest list in the private production workbook.
- Generate unique, unpredictable household invitation codes; never reuse the demo codes.
- Confirm event names, dates, host sides and each household's event assignments.
- Confirm the final RSVP deadline and test closure in a controlled environment.
- Review deployment access, script ownership and the production spreadsheet's sharing permissions.
- Re-run the end-to-end tests against the production deployment using controlled test records.

For the first release, authorised hosts can make manual corrections directly in the private spreadsheet. A separate authenticated admin interface can be considered later.


## 8. Admin household editing

The protected admin dashboard can update an existing household's guest-list side, active guest names and membership, and event assignments. It never reads or changes the household invitation-code hash. New guest IDs are generated by Apps Script. Removed guests are marked inactive instead of deleted, preserving their historical attendance and dietary rows. The household registrant is moved to the first remaining active guest if the current registrant is removed. Event assignments are validated against active events and the event's host side. Each successful change writes an `ADMIN_HOUSEHOLD_UPDATED` audit entry.

Before testing live edits, update the bound Apps Script project with the current `Code.gs`, save, then deploy a new version of the existing web app. Keep using the separate fictional test workbook. The browser's local sample mode only simulates changes in memory and does not write to any spreadsheet.
