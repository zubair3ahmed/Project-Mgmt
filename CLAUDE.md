# Project-Mgmt (StructFlow)

Staff, project and task management portal for a structural design consulting firm.
React 19, Vite, Tailwind v4, shadcn/ui, Zustand, React Router (hash routes).

## Rules for Claude (read first)

1. **Ask before committing.** Never run `git commit`, `git push`, `git merge`, `git rebase`,
   `git reset --hard`, or delete a branch without the user saying yes in this conversation.
   A yes covers that one action only. Show what changed (`git status`, a short summary) when asking.
2. **Work on the `develop` branch.** Do not edit or push `main` directly. Merging into `main` also needs a yes.
3. Edit files freely, but keep changes small and tell the user what changed and why.
4. Never commit secrets (`.env`, tokens, keys). `.env.example` is the only env file in git.
5. Before saying something works, build it (`npm run build`) and check the screen in a browser.

## Commands

```bash
npm install          # first time
npm run dev          # local dev server
npm run build        # app + design system into dist/ (single-file HTML, opens by double-click)
npm run docs:backend # regenerate docs/openapi.yaml, schema.sql, BACKEND.md from src/design-system/backendSpec.js
```

## How the product works (from the client's brief and questionnaire)

- Three roles (client feedback 01/12/2026): **Admin**, **Finance** (new) and **Team member**. Only Finance sees or edits money:
  contract value, milestone amounts, invoices, payment status (always manual), job cost estimation. Admins and members never see
  amounts. Members never see pay rates. Finance signs in as the staff record whose role is `Finance & Accounts` (`lib/roles.js`).
- **Department money** (02/12/2026): finance types each department's cost and revenue on every milestone (`milestone.split`,
  Payments > Department cost & revenue; `lib/departmentMoney.js`). The admin dashboard shows each department's revenue collected,
  cost, receivables (revenue on unpaid milestones) and margin from those figures only; the admin still sees no milestone amounts.
  Finance reports say **Received** and **Cost** for projects.
- **Access requests** (02/12/2026): a team member can ask to join a project (Projects > Request access); its manager (the owner)
  accepts with a level or declines from the top bar (`ProjectRequests`).
  The admin sees every request under the bell, to follow them (view only).
- **Departments** are RCC, Steel and Detailing (`lib/departments.js`). Every team member and every job has one; the admin dashboard has a
  tab per department, with no mixed view. A job needs sq.ft (RCC, Detailing) or tonnage (Steel).
- **Money lives on milestones only, and belongs to finance.** A milestone's weightage % and amount are set by finance only (`BreakupModal`);
  staff and admins add milestones with just a name and due date, and never see shares or amounts. Its amount is
  weightage x contract value until finance changes it. Tasks carry no amount. When the last linked task is done the milestone completes
  and is `ready`; a person on the project presses **Raise invoice** (`requested`); finance generates and sends the invoice (`invoiced`)
  and records payment by hand (`paid`, with `paidDate`). Nothing is automatic. Staff and admins can create and edit milestones (name, project, due date).
- **Currencies:** each project has a country, currency and `fxRate` (rupees per unit, typed by finance; never hard-code
  rates). Project and milestone amounts show in the project currency; cross-project totals use `toBase` (`lib/money.js`).
  Flags are SVG (`components/Flag.jsx`), not emoji. Location search (`lib/places.js`) uses Google Places when
  `GOOGLE_MAPS_API_KEY` is set (dev and Vercel only, never in the committed `dist/`), else a built-in city list.
- Order of setup: project (with client), then milestones, then tasks (finance sets the milestone shares, which should total 100%). Staff can create projects.
- Task and project creation use one typed line ("Column schedule Prestige Towers @Amit !high due fri 8h").
  The parser is rule-based (`src/lib/smartTask.js`, `smartProject.js`), not an LLM.

- **The interface says "job", the code says `task`.** The industry word is job; keep identifiers, API names and storage keys as `task`.
- **Information order:** Project → Milestones → Jobs. A project's page is a board with one column per milestone.
- **Hours are time slots** (date, start, end; helpers in `lib/timeSlots.js`). **One job per time slot:** a person's slots never
  overlap, even for different jobs (`checkSlot` / `slotConflicts`). Team members add, move and resize their own slots
  (`lib/useSlotDrag.js`). **The admin's time log is view only** (01/12/2026, replacing the 29/11 rule that let admins edit).
  **Calls** (`lib/calls.js`) are `type: 'call'` entries with no job: Start call / End call in the top bar (`mode: 'desk'`), or Add a call (tap the day, when it ended and how long; no time lists)
  on the Time Log (`mode: 'away'`). They may overlap job slots but not each other, and the admin sees call time per person.
- **Done jobs hide** from boards after `hideDoneDays` (default 14; admin can change; `lib/doneJobs.js`). Nothing is deleted.
- **Progress is milestone achievement**: completed milestones over all milestones, each counted equally (never by weightage, which would
  leak finance's breakup). Drawn with `components/MilestoneProgress.jsx`.
- **Access is per project:** `write` (edit the project and milestones, add jobs, upload files) or `read` (view only). People see only
  projects they are on. Anyone with write access, and admins, can change the team. Anyone can update status and log hours on jobs assigned to them. Rules live in `lib/access.js`.
- **A completed project is read-only** (`isClosed` in `lib/access.js`) until an admin reopens it; finance can still
  invoice and record payments. It can only be completed when every milestone and job is finished.
- Project categories: To Do (`planning`), In Progress, Completed. The six delivery stages are the milestone template.
- **Jobs views:** board, list and calendar (day or week, no times; `components/JobCalendar.jsx`). A job shows on its due date and
  on days time was logged on it; today also shows every job in progress or in review.
- Top bar: centred search with one global action (admin: Add project, staff: Add job and Start call, finance: none). Other actions sit in the page bar.

## Where things are

- `src/pages/` screens, `src/components/` shared UI, `src/store/` Zustand stores, `src/lib/` helpers.
- `src/store/useStore.js` workspace data, saved to localStorage and synced between tabs (`components/LiveSync.jsx`).
  `useAuth` keeps one session per tab (sessionStorage).
- `src/design-system/` component library page and the backend spec that generates `docs/`.
- `case-study/` the portfolio case study, prototype copy and LinkedIn video. Kept on this computer only, not in git.
- Demo logins (02/12 feedback: each person has their own): admin `admin@structflow.com` / `admin123`; finance
  `finance@structflow.com` / `finance123`; each team member's password is their first name plus `123` (`sneha123`;
  `passwordFor` in `store/useAuth.js`). The sign-in page shows no demo accounts (client feedback 04/12). The admin sees a person's sign-in on their Staff page; list in `docs/TEST-LOGINS.md`. The account menu can start an empty workspace or reload demo data.

## Style

- Form fields use `FormField`: visible label, `*` for required, `optional` for "(optional)", an "e.g." example as the
  placeholder, "Select …" for empty dropdowns, and `hint` for help that must stay on screen. `group` for button sets.
- Times that people pick use `components/TimeField.jsx` (type "2pm" or "1430", or tap the hour then the minute), not the browser's
  time input, whose long list looks dated. `lib/parseTime.js` reads what is typed.
- Design tokens in `src/index.css` (Core UI: 4/8 spacing, 1px card borders, brand blue).
- Every critical action asks for confirmation and ends in a toast with Undo.
- Keep empty states, mobile layout and keyboard access working when changing a screen.
