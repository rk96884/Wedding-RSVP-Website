# Google Sheets RSVP backend (test phase)

This folder contains the Google Apps Script API for the wedding RSVP website.

## Important

- Use a **separate, private test spreadsheet** while working with fictional data.
- Do not add real guest details, household codes, allergy information, spreadsheet IDs or deployment URLs to GitHub.
- The website must call the Apps Script web app; it must never connect directly to the spreadsheet.
- The current React app is still using its local demo data. Frontend integration is the next stage.

## 1. Create the test spreadsheet

1. Create a new Google Sheet in the wedding hosts' Google account.
2. Name it something like `Riya & Guvraj RSVP – TEST`.
3. Open **Extensions → Apps Script**.
4. Replace the editor's starter code with the contents of `Code.gs` in this folder.
5. In **Project Settings**, enable showing the `appsscript.json` manifest and replace it with the manifest in this folder if required.
6. Save the project.

## 2. Initialise the workbook

In the Apps Script editor, select and run `setupWorkbook`.
Approve the Google Sheets permissions. This creates the following tabs:

| Tab | Purpose |
| --- | --- |
| Households | Household side (bride/groom), code hash, registering guest and active status |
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

## 3. Deploy the API

1. In Apps Script, choose **Deploy → New deployment**.
2. Select **Web app**.
3. Set **Execute as** to your account.
4. Set access to **Anyone** so invited guests can use the public website without signing into Google.
5. Deploy and copy the Web app URL. Keep it private until the website integration is ready.
6. Do not put the spreadsheet ID or any Google credentials in the frontend.

The API supports:
- `GET`: health check only.
- `POST action=lookup`: verifies a household and returns only its members, invited event IDs and saved responses.
- `POST action=submit`: validates and saves the complete household attendance and dietary response.

Send POST requests with `Content-Type: text/plain;charset=utf-8` and a JSON body. This avoids a browser CORS preflight. The frontend integration will be implemented and tested separately.

## 4. RSVP deadline

The Events tab contains fictional event records, including a shared Reception (host side `both`) and two placeholder Guvraj-only events. The HouseholdEvents tab assigns each household its own explicit invitations. A household belongs to one guest-list side only (`bride` or `groom`), while shared events such as the main Reception can be assigned to households on either side.

The Settings tab starts with:
- `RSVP_DEADLINE`: `2027-09-01` (provisional).
- `RSVP_ENABLED`: `TRUE`.

The server checks both values on every submission. Setting RSVP_ENABLED to FALSE closes online submissions without affecting household lookup.

## 5. Security notes and remaining hardening

- Household codes are stored as SHA-256 hashes, not plaintext.
- Lookup errors are generic and the API applies a basic per-credential attempt throttle.
- Household membership, event eligibility, required attendance answers and deadline are validated server-side.
- The script does not return the guest list or spreadsheet contents.
- The code is a shared invitation credential, not strong identity proof.
- Apps Script is a lightweight backend; before launch we should test concurrent submissions, abuse limits, deployment permissions and the actual browser CORS behaviour.
- Admin corrections should be made by authorised hosts in the private spreadsheet for this first release. A separate authenticated admin interface can follow.
