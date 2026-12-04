# Backend handoff

Generated from `src/design-system/backendSpec.js`. Regenerate with `npm run docs:backend`.

## 1. Quick start

1. Pick a stack (Node + Express/Fastify + PostgreSQL is the reference assumption).
2. Create the database: `psql -f docs/schema.sql`.
3. Implement the routes in `docs/openapi.yaml` (import it into Postman, Insomnia or Swagger UI to explore it).
4. Run the API, then copy `.env.example` to `.env.local` and set `VITE_API_URL=http://localhost:4000/api`.
5. Replace the mock store calls with `src/api` calls (see section 5).

## 2. Authentication and roles

- `POST /auth/login` with `{ email, password }`. The account decides the role. `as` (`admin`, `finance` or `member`) is optional; the sign-in page does not send it.
- Return `{ token, user: { id, email, role, staffId, name, title } }`. Send the token as `Authorization: Bearer <token>`.
- Reject with 401 for wrong credentials, 403 with code `WRONG_ROLE` when `as` is sent and differs from the account role, 403 with code `ACCOUNT_DISABLED` for inactive staff, and 429 after repeated failures.

## 3. Permissions

| Resource | Admin | Finance | Member |
|---|---|---|---|
| Projects | Create, read, update, delete. No contract value. | Read all. Set currency, contract value and exchange rate. | Create projects. Read, and edit when they have write access, the projects they belong to. No contract value. |
| Tasks | Full access | No access. | Read tasks in own projects. Create tasks assigned to self. Update own tasks. No delete. |
| Task comments | Create, edit own, delete any | No access. | Create. Edit and delete own. |
| Task attachments | Add, remove any | No access. | Add. Remove own. |
| Time logs and calls | Read only, all staff, with call time per person | No access. | Own entries only (full CRUD), including calls. |
| Files | Full access | No access. | Read and upload in own projects. Delete own uploads. |
| Staff | Full access incl. department, rates and salary | No access. | No access. Names and avatars come embedded in task and project responses. |
| Clients | Full access | No access. | Client name only, embedded in project responses. |
| Milestones | Full access, no amounts | Read all. Change amounts. Generate invoices, record payments. | Create and edit in projects with write access; raise the invoice request. No amounts. |
| Invoices and payments | No access (sees the stage only) | Full access. | Raise an invoice request on a completed milestone. |
| Department cost and revenue | Department totals on the dashboard only | Add and view per milestone. | No access. |
| Access requests | Read all, to follow them (manages access directly on the project) | No access. | Ask to join a project. The project manager accepts or declines. |
| Reports | Delivery, hours and calls. No money. | Full access, with job cost estimation. | No access. |
| Users | Full access | No access. | No access. |

## 4. Business rules

- Task.completedDate is set when status becomes "done" and cleared when it moves back.
- Every change to a task's status, assignee, priority or due date inserts a TaskComment with type="system" (the History tab).
- TimeLog create, update and delete must recompute Task.loggedHours.
- One person can book only one job in a time slot: two of their time entries may never overlap, for the same task or different tasks. Slots may touch (one ends when the next starts). Reject an overlapping create or update.
- Milestone payment amount = Project.contractValue x weightage / 100, until finance overrides it. Only finance sets weightage and amounts. Milestones created by staff or admins start at weightage 0.
- Money lives on the milestone only. Tasks never carry an amount; they link to a milestone through Task.milestoneId.
- When the last task linked to a milestone becomes done, set the milestone to completed and paymentStatus to ready. Nothing is invoiced automatically. Moving a task back out of done reopens the milestone unless it is already invoiced or paid.
- Anyone with write access to the project (and admins) may create and edit its milestones, from the six-stage template or as custom ones. A milestone with an invoice request, invoice or payment cannot be edited or deleted.
- Raising an invoice (ready to requested) is done by someone with write access to the project or an admin. Finance generates the invoice (requested to invoiced) and records the payment (invoiced to paid, with paidDate). Payment status is always changed by hand. StructFlow does not send email: finance sends the invoice from their own mail app.
- Revenue collected for a period is the sum of paid milestones whose paidDate falls in it, converted to rupees with Project.fxRate.
- Department figures come only from Milestone.split, typed by finance. Collected = split revenue of milestones paid in the period; receivables = split revenue of unpaid milestones; cost = all split cost; margin = (all split revenue - cost) / all split revenue.
- A team member may have one pending access request per open project they are not on. Only that project's manager decides it. Accepting adds them to teamIds with write or read access.
- Calls (TimeLog type=call) never conflict with job slots, but two calls of one person may not overlap. They do not count toward any project, task or cost.
- Done jobs older than the configured number of days (default 14, or never) are hidden from boards for everyone. They are not deleted and still count toward milestones and reports.
- A job needs a department. sqft is required for RCC and Detailing jobs; tonnage for Steel jobs. A new job needs a client chosen first, then one of that client's projects.
- Project access is per person: write may edit the project and its milestones, add jobs and upload files; read may only view it. Either may change status and log hours on jobs assigned to them. Anyone with write access, and admins, may change the team and access. A person who creates a project is added with write access. When an admin assigns a job to someone outside the project, add them with read access.
- Project progress = completed milestones / all milestones, each counted equally. It must not use weightage, so nobody but finance can work the breakup out.
- A project can be set to completed only when it has milestones, all of them are completed and every job is done. A completed project is read-only (milestones, jobs, hours, files, access) until an admin reopens it. Milestone.paymentStatus may still be updated.
- Enforce role scoping on the server. The React app hides UI by role but the API must refuse the request too.
- Members and admins must never receive contractValue, paymentAmount, invoices or fxRate; only finance does. Members must never receive hourlyRate or monthlySalary.
- Uploads are limited to 10 MB per file and 10 files per task. Validate size and type on the server.

## 5. Swapping the mock store for the API

The React app keeps all data in Zustand (`src/store/useStore.js`) seeded from `src/data/mockData.js`. Pages only read from the store, so the migration is mechanical:

1. Add `hydrate()` to the store: call `api.projects.list()`, `api.tasks.list()` and so on, then `set({ projects, tasks, ... })`. Call it once after login.
2. Convert each action to call the API first, then update state with the server response:

```js
addTask: async (task) => {
  const created = await api.tasks.create(task)
  set(s => ({ tasks: [...s.tasks, created] }))
  return created.id
},
```

3. Remove client-side side effects that the server now owns (history entries, loggedHours, progress, completedDate).
4. Replace `useAuth.login` with `api.auth.login` and store the returned token (`tokenStore` in `src/api/client.js`).
5. Switch file inputs to `api.uploads.upload(files)` and save the returned URLs instead of `URL.createObjectURL`.

## 6. Data model

### Staff  `/staff`

People who work at the firm. Admin-managed. Also the assignee/reporter/manager pool.

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| name | string | yes |  |
| role | string | yes | Job title, e.g. Senior Structural Engineer |
| department | RCC \| Steel \| Detailing |  | Required for team members. Empty for the admin and finance staff. Decides the dashboard tab and the department of the jobs they take. |
| email | string | yes |  |
| phone | string |  |  |
| avatar | string |  | Initials fallback. Photos are served from avatarUrl when present. |
| hourlyRate | number |  | money. Internal cost rate. Never returned to members. |
| monthlySalary | number |  | money. Admin only. |
| joinDate | date |  |  |
| status | active \| inactive | yes |  |

### Client  `/clients`

Companies that commission projects.

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| name | string | yes |  |
| contact | string |  |  |
| email | string |  |  |
| phone | string |  |  |

### ProjectStage  `/project-stages`

Ordered delivery stages every project moves through (Work Order, Framing Layout, Stage 1 ...).

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| name | string | yes |  |
| order | integer | yes | Stored in the SQL column sort_order because ORDER is reserved. |
| optional | boolean |  |  |

### Project  `/projects`

A client engagement. Progress is derived from currentStage.

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| name | string | yes |  |
| clientId | id -> Client | yes | Required for new projects. Older projects may have none. |
| type | Residential \| Commercial \| Industrial \| Institutional \| Infrastructure | yes |  |
| location | string | yes |  |
| country | string | yes | ISO 3166-1 alpha-2. |
| currency | string | yes | ISO 4217. Starts from the country; finance can change it until a payment is invoiced. contractValue and milestone amounts are in this currency. |
| fxRate | number |  | money. Rupees per 1 unit of currency, entered by finance. 1 for INR. Cross-project totals use it. |
| priority | low \| medium \| high \| urgent | yes |  |
| status | planning \| in-progress \| on-hold \| completed | yes |  |
| startDate | date |  |  |
| endDate | date |  |  |
| contractValue | number |  | money. Set by finance (0 until then). Omit from admin and member responses. |
| description | string |  |  |
| managerId | id -> Staff | yes |  |
| createdById | id -> Staff |  | Team members create their own projects; they are added to the team with write access. |
| teamIds | id[] -> Staff |  | Members of the project team (manager excluded). |
| access | string |  | JSON map of staffId to "write" or "read" for people in teamIds. The manager and admins always have write. Only these people can see the project. |
| currentStage | id -> ProjectStage |  |  |
| progress | integer |  | read-only. 0-100, computed from currentStage order. |

### Task  `/tasks`

Unit of work assigned to one person. Changes to status, assignee, priority and due date must write a TaskComment of type "system".

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| title | string | yes |  |
| description | string |  |  |
| projectId | id -> Project | yes |  |
| assigneeId | id -> Staff | yes |  |
| reporterId | id -> Staff |  |  |
| status | backlog \| todo \| in-progress \| review \| done | yes |  |
| priority | low \| medium \| high \| urgent | yes |  |
| type | design \| drafting \| review \| analysis \| estimation \| report \| site-visit \| coordination | yes |  |
| createdDate | date |  | read-only |
| dueDate | date |  |  |
| completedDate | date |  | read-only. Set by the server when status becomes done. |
| department | RCC \| Steel \| Detailing | yes | Defaults to the assignee's department. |
| sqft | number |  | Required when department is RCC or Detailing. |
| tonnage | number |  | Required when department is Steel. |
| estimatedHours | number |  |  |
| loggedHours | number |  | read-only. Sum of TimeLog.hours for this task. |
| tags | string[] |  |  |
| milestoneId | id -> Milestone |  | The milestone this task counts toward. Tasks carry no money: the milestone owns the payment. |

### TaskComment  `/tasks/{taskId}/comments`

Comments and the automatic history feed. type=system entries are written by the server.

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| taskId | id -> Task | yes |  |
| type | comment \| system | yes |  |
| authorId | id -> Staff |  |  |
| authorName | string | yes | Snapshot so history survives staff edits. |
| text | string | yes | @FirstName mentions are plain text. Parse server-side to notify. |
| edited | boolean |  | read-only |
| timestamp | datetime |  | read-only |

### TaskAttachment  `/tasks/{taskId}/attachments`

Files attached to a task. Upload with multipart/form-data, store in object storage, return the URL.

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| taskId | id -> Task | yes |  |
| name | string | yes |  |
| size | integer | yes | Bytes. Limit 10 MB per file, 10 files per task. |
| mimeType | string |  |  |
| url | string | yes | read-only |
| addedById | id -> Staff |  |  |
| addedAt | datetime |  | read-only |

### TimeLog  `/time-logs`

Time a person spent: a job time slot (type=job) or a call (type=call). Creating, editing or deleting a job entry must recompute Task.loggedHours. Calls have no project, task or note.

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| staffId | id -> Staff | yes |  |
| type | job \| call | yes | job is the default. |
| mode | desk \| away |  | Calls only. desk: timed with Start call and End call. away: added afterwards. |
| projectId | id -> Project |  | Job entries only. |
| taskId | id -> Task |  | Job entries only. |
| date | date | yes | Not in the future. |
| start | string | yes | Job: HH:MM in half-hour steps. Call: any minute. |
| end | string | yes | HH:MM, after start. |
| hours | number |  | read-only. end minus start. Job entries 0.5 to 12. Calls at least one minute. |
| description | string |  | Job entries only. |

### Milestone  `/milestones`

Project stage. weightage % of contractValue is the payment due when it is complete. Staff with write access and admins add milestones (name, project, due date); only finance sets weightage and amounts.

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| projectId | id -> Project | yes |  |
| name | string | yes |  |
| weightage | number |  | money. Percent of contract value, set by finance (0 until then). Sum per project must not exceed 100 and should be 100. Never returned to admin or members. |
| status | pending \| in-progress \| completed | yes |  |
| dueDate | date | yes |  |
| completedDate | date |  | read-only |
| paymentAmount | number |  | money. Weightage of the contract value; finance may override it before invoicing. Never returned to admin or members. |
| paymentStatus | pending \| ready \| requested \| invoiced \| paid | yes | pending until its tasks are done; ready when complete; requested when staff raise the invoice; invoiced when finance has sent it; paid when finance records the payment. Every step after ready is a manual action. |
| requestedById | id -> Staff |  | Who raised the invoice request. |
| invoice | string |  | JSON { number, date, dueDate, taxPercent, email, notes, sentAt }, set by finance when the invoice is marked sent. |
| paidDate | date |  | Set by finance when the payment is recorded. Used for the revenue calendar filter. |
| split | string |  | money. JSON { RCC: { cost, revenue }, Steel: {…}, Detailing: {…} } in the project currency, typed by finance. Admins only ever receive department totals. |

### AccessRequest  `/access-requests`

A team member asking to join a project. The project manager accepts or declines it.

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| projectId | id -> Project | yes |  |
| staffId | id -> Staff | yes | Who is asking. |
| status | pending \| accepted \| declined | yes |  |
| createdAt | datetime |  | read-only |
| decidedAt | datetime |  | read-only |

### ProjectFile  `/files`

Documents filed under a project (drawings, contracts, photos). Created on project creation and from the Files page.

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| projectId | id -> Project | yes |  |
| name | string | yes |  |
| folder | Drawings \| Reports \| Estimates \| Contracts \| Site Photos \| Correspondence \| Specifications | yes |  |
| type | string |  | File extension without dot. |
| size | integer |  | Bytes. |
| uploadedBy | id -> Staff |  |  |
| date | date |  | read-only |
| url | string | yes | read-only |

### Activity  `/activities`

Audit feed of notable events (task created, file uploaded, staff added). Written by the server.

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| type | string | yes |  |
| userId | id -> Staff |  |  |
| projectId | id -> Project |  |  |
| taskId | id -> Task |  |  |
| message | string | yes |  |
| timestamp | datetime |  | read-only |

### User  `/users`

Login accounts. role decides what the UI and API expose. staffId links an account to a Staff record.

| Field | Type | Required | Notes |
|---|---|---|---|
| id | id |  | read-only |
| email | string | yes |  |
| passwordHash | string | yes | write-only. bcrypt or argon2. Never returned. |
| role | admin \| finance \| member | yes | finance is for the staff member whose job role is Finance & Accounts. |
| staffId | id -> Staff |  |  |

## 7. Additional endpoints

| Method | Path | Roles | Purpose |
|---|---|---|---|
| POST | `/auth/login` | public | Sign in with email and password. Returns { token, user }. |
| GET | `/auth/me` | any | Current user from the bearer token. |
| POST | `/auth/logout` | any | Invalidate the session (optional for stateless JWT). |
| POST | `/uploads` | any | multipart/form-data upload to object storage. Returns { url, name, size, mimeType }. |
| GET | `/search?q=` | any | Global search used by the command palette. Returns projects, tasks, staff, files already filtered by the caller's access. |
| PATCH | `/projects/{id}/stage` | admin | Move a project to a stage and recompute progress. |
| GET | `/reports/projects` | admin, finance | Revenue, staff cost and margin per project (finance). Admins get hours and job counts only. |
| GET | `/reports/staff` | admin, finance | On-time rate, hours, call time and performance score per person. Cost and revenue for finance only. |
| PATCH | `/projects/{id}/commercials` | finance | Set currency, contractValue and fxRate. Re-prices milestones that are not invoiced yet. |
| POST | `/milestones/{id}/invoice-request` | admin, member with write access | Raise the invoice request (ready to requested). No amount or share is needed or returned. |
| PUT | `/milestones/{id}/split` | finance | Save cost and revenue for RCC, Steel and Detailing. |
| GET | `/projects/requestable` | member | Open projects the caller is not on: name, client, city and owner only. |
| POST | `/access-requests/{id}/decision` | project manager | Accept (with access level) or decline. |
| PATCH | `/projects/{id}/breakup` | finance | Set weightage for each of the project's milestones (total at most 100). Re-prices milestones that are not invoiced yet. |
| POST | `/milestones/{id}/invoice` | finance | Generate the invoice and mark it sent (requested to invoiced). Body: number, date, dueDate, taxPercent, email, notes. |
| POST | `/milestones/{id}/payment` | finance | Record the payment (invoiced to paid) with its date. DELETE moves it back to invoiced. |
| POST | `/calls/start` | member | Start the caller's call timer. POST /calls/end saves it as a TimeLog of type call. |
| GET | `/dashboard?department=RCC|Steel|Detailing&from=&to=` | admin | Department overview with revenue collected for a month, range or year. |
