# Market Monitor

Personal financial monitoring and portfolio tracking web application.

## Quick start

```powershell
# 1. Create .env (if you have not already)
Copy-Item .env.example .env
# or: npm run setup

# 2. Install dependencies
npm install

# 3. Start PostgreSQL + Redis (pick one option below)

# 4. Run database migration
npm run db:migrate

# 5. Start the app
npm start
```

- Web: http://localhost:5173
- API: http://localhost:3000/api/v1/health

### Database options (Docker not required)

**Option A — Docker Desktop (recommended if available)**

```powershell
npm run docker:up
```

**Option B — Native PostgreSQL on Windows**

1. Install [PostgreSQL for Windows](https://www.postgresql.org/download/windows/)
2. Create database and user matching `.env`:

```sql
CREATE USER market_monitor WITH PASSWORD 'market_monitor';
CREATE DATABASE market_monitor OWNER market_monitor;
```

3. Run `npm run db:migrate`

**Option C — Cloud PostgreSQL (no local install)**

Use a free [Neon](https://neon.tech) or [Supabase](https://supabase.com) database and set `DATABASE_URL` in `.env`.

> Redis is only needed from Phase 2 (background jobs). Phase 1 auth works with PostgreSQL alone.

### Common commands

| Command | Purpose |
| --- | --- |
| `npm start` | Start API + web dev servers |
| `npm run dev:api` | API only |
| `npm run dev:web` | Web only |
| `npm run db:migrate` | Apply database migrations |
| `npm run docker:up` | Start PostgreSQL + Redis via Docker |

## Project structure

```text
apps/api/          NestJS backend + Prisma + worker
apps/web/          React SPA (Vite + Tailwind)
packages/shared/   Shared DTO types
packages/domain/   Pure portfolio/alert math
docs/              Project plan and data provider research
```

## Development phases

| Phase | Status |
| --- | --- |
| 1 — Skeleton + auth | **In progress** |
| 2 — Markets + watchlist | Planned |
| 3 — Portfolio + dashboard | Planned |
| 4 — Ingestion hardening | Planned |
| 5 — Daily reports | Planned |
| 6 — Alerts | Planned |
| 7 — Composition | Planned |

See [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md) for the full plan.
