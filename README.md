# StructFlow

Staff, project, job, time and payment management for a structural design consulting firm.

**What this repository is:** a finished front-end prototype. There is **no backend yet**. All data is demo data
held in the browser (`localStorage`), and sign-in is checked in the browser. The API contract and database
schema for the backend are in [`docs/`](docs/).

## Run it

Needs Node 20.19+ or 22.12+ (`.nvmrc` says 22).

```bash
git clone git@github.com:zubair3ahmed/Project-Mgmt.git
cd Project-Mgmt
git checkout develop
npm ci
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Local dev server |
| `npm run build` | App and design system page into `dist/` (single HTML files) |
| `npm run lint` | Lint |
| `npm run docs:backend` | Regenerate `docs/openapi.yaml`, `schema.sql`, `BACKEND.md` |

### Demo accounts (demo data only)

The sign-in page shows no accounts; type one of these.

| Role | Email | Password |
|---|---|---|
| Admin | admin@structflow.com | admin123 |
| Finance | finance@structflow.com | finance123 |
| Project manager (a team member who owns projects) | priya.p@structflow.com | priya123 |
| Team member | sneha.k@structflow.com | sneha123 |

Every team member has their own password: first name plus `123`. All accounts are in [docs/TEST-LOGINS.md](docs/TEST-LOGINS.md).

To start over, use **Reload demo data** in the account menu.

## For backend and integration developers

Start with [docs/HANDOVER.md](docs/HANDOVER.md).

| File | Contents |
|---|---|
| [docs/HANDOVER.md](docs/HANDOVER.md) | Where to start, what is mocked, known gaps |
| [docs/BACKEND.md](docs/BACKEND.md) | Roles, permissions, business rules, data model |
| [docs/openapi.yaml](docs/openapi.yaml) | REST API contract |
| [docs/schema.sql](docs/schema.sql) | PostgreSQL schema |

The three generated files come from `src/design-system/backendSpec.js`. Edit that, not the output.

## Where things are

```
src/pages/          screens (finance/ for the finance role)
src/components/     shared UI
src/store/          Zustand stores; useStore.js holds all workspace data
src/lib/            business rules (access, payments, time slots, money)
src/data/           demo data
src/api/            fetch client for the future backend (not called by the screens yet)
src/design-system/  component library page and the backend spec
public/             static files
dist/               committed build, opens by double-click
```

## Branches

Work on `develop` (or a branch from it) and open a pull request. `main` deploys to production on Vercel.
Never commit `.env` files or keys.

[CLAUDE.md](CLAUDE.md) records the product rules agreed with the client; it is worth reading even if you do not use Claude.
