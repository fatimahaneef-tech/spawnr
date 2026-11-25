# Spawnr — Company Platform (Milestone 1)

A self-service platform that lets companies create **isolated, temporary, TTL-bound
development and testing environments** for their applications. This repository is the
**company-platform milestone**: dashboard, authentication, company isolation,
roles, and metadata management. The Python Kubernetes orchestration engine plugs in
later (see [Integrating the orchestration engine](#integrating-the-orchestration-engine)).

## Stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS + shadcn/ui |
| Backend  | Node.js + Express REST API |
| Database | PostgreSQL (SQL migrations in `server/migrations/`) |

## Repository layout

```
.
├── src/                  # React dashboard (Vite root)
│   ├── lib/api/          # API contract, HTTP client, and dev mock adapter
│   ├── components/       # Layout, status badges, dialogs, shared primitives
│   └── pages/            # Overview, Environments, Workspaces,
│                         # Repositories & Templates, Employees, Settings, auth
├── server/               # Express API
│   ├── migrations/       # SQL migrations (companies, users, workspaces,
│   │                     # repositories, application_templates, environments)
│   └── src/
│       ├── middleware/   # JWT auth, role-based authorization, Zod validation
│       ├── routes/       # auth, overview, workspaces, repositories,
│       │                 # templates, environments, employees, company
│       └── services/     # orchestrator client stub (Python engine)
├── docker-compose.yml    # Local PostgreSQL
├── .env.example
└── README.md
```

## Quick start (local, real backend)

Prerequisites: Node.js 20+, Docker (for PostgreSQL).

```bash
# 1. Start PostgreSQL
docker compose up -d

# 2. Configure
cp .env.example server/.env   # backend config (set JWT_SECRET: openssl rand -hex 32)
cp .env.example .env          # frontend config (Vite reads VITE_* from repo root)

# 3. Backend: install, migrate, (optionally) seed, run
cd server
npm install
npm run migrate
npm run seed                  # optional demo company: admin@demo.dev / demo-password-123
npm run dev                   # http://localhost:4000

# 4. Frontend (new terminal, from repo root)
npm install
npm run dev                   # http://localhost:5173 (Vite default)
```

The frontend reads `VITE_API_URL` from `.env`. If omitted, it calls the same-origin `/api` routes (recommended behind a production reverse proxy). For local development, set `VITE_API_URL=http://localhost:4000`. Production must use the real Express API and persistent PostgreSQL; mock mode is only for isolated UI demos.

## Development mock mode

If `VITE_MOCK_MODE=true` is explicitly set, the dashboard runs
against an in-browser mock adapter:

- A persistent amber **"Development mock mode"** banner is shown.
- Data lives in `localStorage` (this browser only).
- Environment provisioning is **simulated** (queued → provisioning → ready with a
  fake `*.preview.spawnr.dev` URL). No containers are created.

Use it for UI work and demos only. It never touches real infrastructure.

## API overview

All endpoints except `/api/auth/*` and `/api/health` require
`Authorization: Bearer <jwt>`. Every query is scoped to the caller's company
(`company_id` from the JWT) — cross-company access is impossible by construction.

| Method | Endpoint | Roles | Description |
|--------|----------|-------|-------------|
| POST | `/api/auth/register` | public | Create company + first admin |
| POST | `/api/auth/login` | public | Email + password → JWT |
| GET  | `/api/auth/me` | any | Current user + company |
| GET  | `/api/overview` | any | Dashboard stats + recent environments |
| GET/POST | `/api/workspaces` | any / admin+developer | List / create |
| DELETE | `/api/workspaces/:id` | admin | Delete workspace |
| GET/POST | `/api/repositories` | any / admin+developer | List / connect repo |
| DELETE | `/api/repositories/:id` | admin | Remove repo |
| GET/POST | `/api/templates` | any / admin+developer | List / build template |
| GET/POST | `/api/environments` | any / admin+developer | List / queue environment |
| POST | `/api/environments/:id/extend` | admin+developer | Extend TTL by N hours |
| DELETE | `/api/environments/:id` | admin, or owning developer | Destroy environment |
| GET  | `/api/employees` | any | List members |
| POST | `/api/employees/invite` | admin | Invite member with role |
| PATCH | `/api/employees/:id` | admin | Change role |
| DELETE | `/api/employees/:id` | admin | Remove member |
| PATCH | `/api/company` | admin | Update company profile |

## Security notes

- Passwords are hashed with **bcrypt** (cost 10); plaintext never stored or returned.
- Sessions are **JWTs** (`JWT_SECRET`), 7-day expiry by default.
- Auth endpoints are rate-limited; all bodies validated with **Zod**; all SQL is
  parameterized; helmet sets security headers; CORS is restricted to `CORS_ORIGIN`.
- `password_hash` is never selected into API responses (see `server/src/rows.js`).
- Role authorization is enforced **server-side** (`requireRole`) — the UI hides
  controls too, but the API is the real gate.

## Integrating the orchestration engine

`POST /api/environments` inserts a row with status `queued` and dispatches to
`{ORCHESTRATOR_URL}/provision` (fire-and-forget; see
`server/src/services/orchestrator.js`). The Python engine should:

1. `POST /provision` → build/apply a namespace from the template, then call back
   (or expose a status endpoint) so the API can set `status = 'ready'` and
   `preview_url`.
2. `POST /destroy` → tear down the namespace when an environment is destroyed.
3. `POST /extend` → reschedule TTL cleanup when `expires_at` changes.

Until `ORCHESTRATOR_URL` is set, dispatch calls are logged and skipped, and
environments remain visibly `queued` — the platform never fakes running workloads.

## Production deployment requirements

- Deploy `server/` as a persistent Node.js service.
- Provision a persistent PostgreSQL database and set `DATABASE_URL`.
- Set a unique random `JWT_SECRET` (for example, `openssl rand -hex 32`).
- Set `CORS_ORIGIN` to the exact frontend origin when frontend/API are on different origins.
- Set frontend `VITE_API_URL` to the public API base URL, or leave it empty only when a reverse proxy routes same-origin `/api` requests to Express.
- Run `npm run migrate` against the production database before starting the API.
- Do not enable `VITE_MOCK_MODE` in production. Browser-local mock registrations are not real accounts and are not shared across browsers/devices.
- A public dashboard URL alone is not a deployment of the API, database, or Kubernetes engine. Verify `/api/health`, register a test company, log out, and log back in before announcing the deployment as functional.

## Testing the API

```bash
# Register a company
curl -X POST http://localhost:4000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"companyName":"Acme","name":"Ada","email":"ada@acme.dev","password":"supersecret1"}'

# Login → token
TOKEN=$(curl -s -X POST http://localhost:4000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ada@acme.dev","password":"supersecret1"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')

# Create a workspace
curl -X POST http://localhost:4000/api/workspaces \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"payments","description":"Payments service"}'
```
