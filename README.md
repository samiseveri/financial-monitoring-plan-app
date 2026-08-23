# Market Monitor

Personal financial monitoring and portfolio tracking web application.

## Quick start

```bash
# 1. Copy environment file
cp .env.example .env

# 2. Start PostgreSQL + Redis
npm run docker:up

# 3. Install dependencies
npm install

# 4. Run database migration
npm run db:migrate

# 5. Start API and web (separate terminals)
npm run dev:api
npm run dev:web
```

- Web: http://localhost:5173
- API: http://localhost:3000/api/v1/health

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
