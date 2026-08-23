# Market Monitor — Project Plan

This repository contains a **technical project plan only**. No application code has been written yet.

## What will be built

A **full-stack web application** where the **React website is the main product**:

- Dashboard, portfolio, watchlist, markets search, instrument detail
- Fund/index composition (when data allows)
- Alerts and notifications
- Automated reports (daily through annual) with **immutable historical snapshots**
- Settings

It is a personal **monitoring and analytics** system — not trading, not investment advice.

## Documents

| Document | Description |
| --- | --- |
| [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md) | Complete plan v2: frontend, reporting architecture, scope tiers, implementation order |
| [docs/DATA_PROVIDERS.md](docs/DATA_PROVIDERS.md) | Verified market-data API comparison (Nordic/EU, holdings, licensing) |

## Scope tiers (solo thesis)

| Tier | What |
| --- | --- |
| **MVP** | Usable website: auth, dashboard, portfolio, watchlist, search, instrument charts |
| **Thesis-critical** | Daily reports + history, snapshots, alerts, composition, calendar-aware jobs |
| **Extended** | Monthly/quarterly/annual reports, PDF/CSV, benchmarks, dashboard customization |
| **Future** | Nordnet sync, news, push, real-time feeds |

## Stack (proposed)

- **Frontend:** React, TypeScript, Vite, Tailwind, shadcn/ui, TanStack Query, Recharts
- **Backend:** NestJS, Prisma, PostgreSQL, BullMQ, Redis
- **Data:** EODHD (primary, pending probes), ECB (FX)

## Status

Planning complete (v2). Next step: approve scope, then Phase 0 provider probes before coding.
