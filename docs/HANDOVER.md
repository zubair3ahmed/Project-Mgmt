# Developer handover

## Where the app stands

| Area | Today | Needed |
|---|---|---|
| Data | Zustand store saved to `localStorage` (`src/store/useStore.js`), seeded from `src/data/mockData.js` | Database and API |
| Sign-in | Checked in the browser with fixed demo passwords (`src/store/useAuth.js`) | Real accounts, hashed passwords, tokens |
| Permissions | The screens hide things by role (`src/lib/access.js`) | The server must enforce them too |
| Files and attachments | Held in the browser only | Object storage |
| Invoices | Marked as sent by hand; the app sends no email | Decide whether the server should send them |
| Live updates | Between browser tabs only (`src/components/LiveSync.jsx`) | Push or polling |
| Location search | Built-in city list; Google Places if `GOOGLE_MAPS_API_KEY` is set | A restricted API key |

## Suggested order

1. Load `schema.sql` into PostgreSQL: `psql -d structflow -f docs/schema.sql`.
2. Build sign-in (`/auth/login`, `/auth/me`) and role checks. Permissions are in `BACKEND.md` section 3.
3. Build the read endpoints, then `hydrate()` the store from them (`BACKEND.md` section 5).
4. Move each store action to the API, with its business rules (`BACKEND.md` section 4) on the server.
5. Uploads, then search, dashboard and reports.

`src/api/index.js` already has a function for each endpoint. No screen calls it yet.

## The rule that matters most

Only **finance** may receive money: contract values, milestone shares and amounts, invoices and exchange rates.
Admins get department totals only. Team members get no money and no pay rates. Filter this in API responses.

## Gaps in the spec: decide these first

- **Running calls** (`activeCalls`) have `/calls/start` in the contract but no table, and `/calls/end` is only
  described in the text of the start endpoint.
- **Workspace settings** such as "hide done jobs after N days" (`hideDoneDays`) have no table or endpoint.
- **JSON fields** (`projects.access`, `milestones.invoice`, `milestones.split`) are `jsonb` in the schema but
  typed as strings in `openapi.yaml`. Define their shapes, or move them into tables.
- **Team membership** is split between `project_members` and the `projects.access` JSON. A role column on
  `project_members` would be simpler.
- **Project manager** is whoever is in `managerId`; it is not a separate role. They decide access requests.
- **Client module** (brands) is still waiting for a product decision.
- **Sign-up, password reset and email** are not designed.

## Checked and not checked

`schema.sql` loads into an in-memory PostgreSQL (PGlite) and `openapi.yaml` passes validation. Neither has been
run against a real server, and there are no automated tests in this repository.
