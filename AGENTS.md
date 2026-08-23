# AGENTS.md

## Cursor Cloud specific instructions

### Repository state (important)

This repository currently contains **planning/documentation only** — there is **no application code, no `package.json`, no lockfiles, and no tests**. The tracked files are:

- `README.md` — project overview
- `docs/PROJECT_PLAN.md` — full technical plan (v2)
- `docs/DATA_PROVIDERS.md` — market-data API comparison
- `gitignore.txt` — a plain file (note: **not** a real `.gitignore`)

Because nothing is implemented yet, there is nothing to lint, build, run, or test. Do not fabricate an application or scaffold the full stack unless a task explicitly asks for it.

### Planned stack (from `docs/PROJECT_PLAN.md`, not yet built)

- **Frontend:** React + TypeScript + Vite + Tailwind + shadcn/ui + TanStack Query + Recharts (this is the primary product)
- **Backend:** NestJS + Prisma + PostgreSQL + BullMQ + Redis (modular monolith + worker)
- **Data providers:** EODHD (market data), ECB (FX)
- **Intended layout:** a pnpm monorepo with `apps/web`, `apps/api`, and shared `packages/` (see section 24 of the plan)

### Update script behavior

The startup update script is intentionally a **guarded no-op** while the repo is docs-only. It auto-detects a root Node package manifest and installs dependencies only if one exists:

- `pnpm-lock.yaml` → `pnpm install --frozen-lockfile`
- `package-lock.json` → `npm ci`
- `yarn.lock` → `yarn install --frozen-lockfile`
- bare `package.json` → `npm install`
- otherwise → prints a message and exits 0

Once real code lands, revisit the update script and this file. If the planned pnpm monorepo is scaffolded, `pnpm install` at the repo root will cover all workspaces (`pnpm` 10.x is preinstalled). A NestJS/Prisma backend will also need Postgres and Redis running plus `prisma generate`/migrations before the API can start; add those to `start`/`terminals` (not the install script) when the backend exists.

### Toolchain available in this environment

Node `v22.x`, npm `10.x`, pnpm `10.x`, Python `3.12`, git `2.43`.
