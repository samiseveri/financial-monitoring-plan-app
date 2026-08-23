# Personal Market Monitor — Technical Project Plan (v2)

**Status:** Planning only. No implementation in this repository yet.  
**Audience:** Solo software-engineering thesis — review and approve before any code is written.  
**Date:** 23 August 2026 (updated with frontend + reporting requirements)  
**Companion:** [DATA_PROVIDERS.md](./DATA_PROVIDERS.md) — verified API comparison.

---

## Table of contents

1. [Final project definition](#1-final-project-definition)
2. [Recommended thesis title](#2-recommended-thesis-title)
3. [Research questions](#3-research-questions)
4. [System requirements](#4-system-requirements)
5. [MVP](#5-mvp)
6. [Thesis-critical features](#6-thesis-critical-features)
7. [Optional / extended features](#7-optional--extended-features)
8. [Future (out of thesis scope)](#8-future-out-of-thesis-scope)
9. [Frontend architecture](#9-frontend-architecture)
10. [Backend architecture](#10-backend-architecture)
11. [Database architecture](#11-database-architecture)
12. [Market-data architecture](#12-market-data-architecture)
13. [Portfolio calculation architecture](#13-portfolio-calculation-architecture)
14. [Alert architecture](#14-alert-architecture)
15. [Report architecture (daily → annual)](#15-report-architecture-daily--annual)
16. [Report storage / snapshot strategy](#16-report-storage--snapshot-strategy)
17. [Notification architecture](#17-notification-architecture)
18. [Authentication / security](#18-authentication--security)
19. [Testing strategy](#19-testing-strategy)
20. [Deployment architecture](#20-deployment-architecture)
21. [External API / provider comparison](#21-external-api--provider-comparison)
22. [Main technical risks](#22-main-technical-risks)
23. [Development phases](#23-development-phases)
24. [Recommended project folder structure](#24-recommended-project-folder-structure)
25. [Architecture diagram & recommended implementation order](#25-architecture-diagram--recommended-implementation-order)

---

## 1. Final project definition

### What this is

A **full-stack personal financial monitoring and portfolio tracking web application**. The **React SPA is the product** — not an admin panel, not a CLI companion, not an API-only backend with a thin UI.

You use a modern, responsive website to:

- manage portfolio and transactions
- maintain a watchlist
- search and inspect instruments
- view fund/index composition when data exists
- configure and review alerts
- read generated reports (daily through annual) from immutable history
- adjust application settings

The backend exists to ingest delayed/EOD market data, compute portfolio metrics, generate scheduled reports, evaluate alerts, and persist **point-in-time snapshots** so historical reports stay truthful.

### What this is not

- Not automated trading or a broker
- Not investment advice, stock prediction, or AI recommendations
- Not Nordnet account integration in v1 (optional future import only)
- Not a “real-time trading terminal” — delayed/EOD data with honest timestamps

### Product principles

1. **The website is the interface.** Every core workflow is completable in the browser on desktop and mobile.
2. **Correctness over theatre.** Timestamped delayed/EOD data beats fake live ticks.
3. **Degrade honestly.** Missing composition weights → partial UI, not invented numbers.
4. **Immutable reports.** Old reports show what was true when generated, not today’s recalculated state.
5. **Provider independence.** Market data behind an adapter port.
6. **Solo-operable.** One modular monolith, one worker, PostgreSQL, Redis — no microservice fleet.
7. **Thesis = software engineering.** Ingestion reliability, scheduled jobs, snapshots, alerts, report generation — not alpha.

### Thesis artefact “done”

A system you actually use daily, with:

- a polished dashboard and portfolio UI
- daily reports stored and browsable by date
- alerts that fire once per session with cooldowns
- composition views that work for some ETFs and degrade for Finnish funds
- tests on portfolio math, report snapshots, and alert idempotency
- a written analysis of trade-offs (calendars, incomplete APIs, snapshot consistency)

---

## 2. Recommended thesis title

**Preferred:**

> Design and Implementation of an Event-Driven Personal Financial Monitoring, Reporting, and Notification System

**Alternative (emphasises snapshot/report consistency):**

> Design and Implementation of a Snapshot-Based Portfolio Monitoring and Automated Reporting System

**Avoid:** “real-time trading”, “AI”, “prediction”, “Robo-advisor”, “optimal portfolio”

---

## 3. Research questions

Use four primary questions; a fifth supports portfolio math.

**RQ1 — External data integration**  
How can a modular system ingest, normalize, and persist market data from rate-limited third-party APIs so quotes, history, and compositions remain usable when the provider is slow, incomplete, or unavailable?

**RQ2 — Calendar-aware automation**  
How should exchange calendars, time zones, and scheduled jobs be combined so alerts and reports (daily through annual) run after the relevant markets have closed, rather than on a naive global cron?

**RQ3 — Alert reliability**  
How can a rule-based alert engine guarantee at-most-one user-visible notification per (alert, instrument, market session) under worker retries, duplicate quote updates, and delayed prices?

**RQ4 — Temporal consistency in reports**  
How should portfolio values, prices, FX rates, and fund/index compositions be snapshotted so that historical reports remain accurate representations of the past, independent of later market-data revisions?

**RQ5 (supporting) — Multi-currency portfolio math**  
How should multi-currency transactions be aggregated into EUR-denominated portfolio metrics using official reference FX rates without implying false precision?

### Evaluation (not stock-picking)

- Golden-file tests for portfolio and report calculations
- Fault injection on the provider adapter (429, timeout, empty holdings)
- Replay of duplicate domain events → single alert execution
- Compare stored report JSON to live recalculation → must differ after a price revision (proves immutability)
- Qualitative architecture comparison (polling vs in-process events; snapshot vs live query for old reports)

---

## 4. System requirements

### 4.1 Functional — Web frontend (mandatory)

The frontend is **required** for all user-facing workflows.

#### Navigation (primary)

`Dashboard` · `Portfolio` · `Watchlist` · `Markets` · `Reports` · `Alerts` · `Settings`

(`Markets` = search/browse entry; can merge with Watchlist in MVP if needed, but plan for separate route.)

#### FR-WEB-1 Dashboard

| Element | Requirement |
| --- | --- |
| Portfolio value | Total in user base currency (EUR) |
| Today P/L | Currency + % |
| Total P/L | Unrealized + % return |
| Allocation | Chart + table (by position; by type if available) |
| Best / worst | Top performer and laggard today |
| Watchlist snippet | Key instruments + daily % |
| Recent alerts | Last N triggered/suppressed |
| Latest report | Link to most recent daily report |
| Market movements | Optional index tiles (OMXH25, S&P 500, etc.) if in system/user watchlist |
| Customization | **Extended:** pin/hide widgets; MVP uses fixed layout |

#### FR-WEB-2 Portfolio page

Full CRUD for investments via **transactions** (not a fake “quantity field” on a holding row).

| Action | Requirement |
| --- | --- |
| Add investment | Search instrument → first buy transaction |
| Remove | Sell out or remove position when qty = 0 |
| Transactions | Add, edit, delete with validation |
| Multi-lot | Example: NVDA 4 @ €100 + 2 @ €120 → correct average cost |
| Display per holding | Avg cost, invested, market value, unrealized P/L, % return, today P/L, allocation |
| Display per transaction | Optional expand row on holding |

Transaction fields: type (buy/sell), quantity, price, date, currency, optional fee.  
**Extended:** deposit/withdrawal cash events for monthly report “contributions”.

#### FR-WEB-3 Watchlist page

Search, add, remove, view price, daily change, performance periods, link to detail.  
**Extended:** tags/sections (“Nordic”, “Tech ETFs”).

#### FR-WEB-4 Instrument search (`Markets`)

Search box with debounced API results showing:

- Name
- Exchange label (e.g. `NASDAQ: NVDA`, `Xetra: NVD`)
- Currency
- Type (Stock, ETF, Fund, Index)

Actions: **Add to watchlist** · **Add to portfolio** (opens transaction form).

#### FR-WEB-5 Instrument detail page

| Section | Content |
| --- | --- |
| Header | Name, ticker, exchange, currency, type, as-of price, delay badge |
| Performance | Daily abs + % ; periods 1D, 1W, 1M, 3M, 6M, 1Y, 5Y |
| Since purchase | If held: return since first buy (position-level) |
| Chart | Interactive historical chart with range selector |
| Metadata | ISIN, sector, etc. when available |
| Composition | For fund/index — see FR-WEB-6 |
| News | **Future** — optional block |

#### FR-WEB-6 Fund/index composition (on detail + portfolio context)

Table: name, ticker, current value or price, daily %, weight %, optional contribution estimate.  
Show freshness: “Holdings as of 2026-08-20”.  
States: full · partial (top 10) · unavailable · stale.  
**Extended:** historical composition timeline picker.

#### FR-WEB-7 Alerts page

CRUD, enable/disable, list executions, channel toggles.  
Condition types: price above/below; daily % above/below; portfolio daily P/L threshold; fund/index daily %; constituent daily % (if composition exists).  
Cooldown per alert. Examples from spec supported.

#### FR-WEB-8 Reports page

Filter: Daily · Weekly · Monthly · Quarterly · Annual.  
Browse history tree:

```text
2026
 ├── January
 │    ├── Daily reports (list by date)
 │    └── Monthly report
 ├── Q1 … Q4
 └── Annual report
```

Open report in web view. **Extended:** PDF download, CSV export for tables.

#### FR-WEB-9 Settings

Base currency, timezone, email for notifications, report email toggle, alert defaults, theme (light/dark — **extended** if time tight: dark-first or system preference only).

### 4.2 Functional — Backend / automation

| ID | Requirement |
| --- | --- |
| FR-BE-1 | REST API for all frontend operations; no direct provider calls from browser |
| FR-BE-2 | Background ingestion for watched + held instruments + capped constituents |
| FR-BE-3 | Exchange-calendar-aware job scheduling |
| FR-BE-4 | Daily report auto-generation after relevant closes |
| FR-BE-5 | Monthly / quarterly / annual report generation on last trading day of period — **Extended** (architecture in v1, generators phased) |
| FR-BE-6 | Immutable report documents stored at generation time |
| FR-BE-7 | Alert evaluation on quote sync + safety cron |
| FR-BE-8 | In-app + email notifications |
| FR-BE-9 | Auth: register, login, logout; all data user-scoped |

### 4.3 Non-functional

| ID | Requirement |
| --- | --- |
| NFR-1 | Portfolio figures match spreadsheet to €0.01 |
| NFR-2 | Every price shows `as_of`, `source`, `quality` (eod/delayed/stale/missing) |
| NFR-3 | Dashboard p95 < 500 ms — reads DB snapshots, not vendor |
| NFR-4 | Responsive: usable at 375px width |
| NFR-5 | WCAG-minded: colour not sole indicator of gain/loss (icons/labels) |
| NFR-6 | Idempotent jobs; safe retries |
| NFR-7 | Personal-use data licensing; no scraping |
| NFR-8 | Secrets server-side only |

---

## 5. MVP

Minimum **usable full-stack web app** + foundation for thesis. You can log in and manage a real portfolio without reports/alerts yet.

### MVP includes

**Frontend (complete shell, core pages)**

- Auth pages (login/register)
- Layout + navigation (all routes exist; some pages simpler)
- **Dashboard** — portfolio value, today/total P/L, allocation chart, watchlist snippet (fixed layout)
- **Portfolio** — transactions CRUD, holdings table with avg cost, P/L, allocation
- **Watchlist** — add/remove, price, daily change
- **Markets** — search UI with exchange/currency/type disambiguation
- **Instrument detail** — price, chart (EOD), periods 1D–1Y (5Y if history ingested)
- **Settings** — base currency, timezone
- Placeholder routes for Reports / Alerts (“coming soon” or empty state)

**Backend**

- NestJS API + Prisma + PostgreSQL
- Auth (session cookies)
- Instrument search + catalog persistence
- Watchlist + portfolio + transactions API
- EODHD adapter (or mock) + ECB FX
- Quote/bar ingestion jobs for user instruments
- Dashboard aggregate endpoint (reads snapshots)

**Not in MVP**

- Alerts firing
- Generated reports (beyond manual dashboard)
- Composition section (can show “unavailable” stub)
- PDF export
- Monthly/quarterly/annual reports

### MVP exit test

You enter NVIDIA (or Nokia) via search, add two buys at different prices, open the dashboard next morning, and see correct average cost and EUR value from stored EOD — **entirely through the website**.

---

## 6. Thesis-critical features

Required to demonstrate RQ1–RQ4 in code and thesis text. Build immediately after MVP.

| Feature | Why thesis-critical |
| --- | --- |
| **Daily report** + immutable JSON snapshot | RQ2, RQ4 |
| **Report history UI** (daily only minimum) | RQ4 — proves storage model |
| **Calendar-aware scheduler** (HE, US, …) | RQ2 |
| **Portfolio daily snapshots** (input to reports) | RQ4 |
| **Alert engine** + executions + cooldowns | RQ3 |
| **In-app notifications** | RQ3 delivery path |
| **Composition ingest + UI** (with degradation) | RQ1, RQ4 |
| **Composition snapshots** at report time | RQ4 |
| **Provider resilience** (retry, stale UI, rate limit) | RQ1 |
| **Email notifications** (at least one external channel) | RQ3 |
| **Frontend: Alerts page** (full) | Product + demo |
| **Frontend: Reports page** (daily browse + view) | Product + demo |
| **Frontend: Composition on instrument detail** | Core differentiator |
| **Golden tests** for portfolio + daily report builder | Evaluation |

### Thesis-critical does *not* require

- Monthly/quarterly/annual reports (those are extended — but **ReportService architecture** must be designed now)
- PDF export
- Dashboard widget customization
- Benchmark comparison charts
- Weekly reports

---

## 7. Optional / extended features

Implement if MVP + thesis-critical are stable and time remains. Architecture already supports them.

| Feature | Notes |
| --- | --- |
| **Weekly reports** | Reuse `PeriodReportGenerator` with ISO week boundaries |
| **Monthly reports** | Start/end value, monthly return, per-investment table, allocation change |
| **Quarterly reports** | Q1–Q4 summaries |
| **Annual reports** | Full year narrative + monthly/quarterly rollups |
| **Cash deposits/withdrawals** | Transaction type `deposit`/`withdrawal` for contribution tracking in period reports |
| **Benchmark comparison** | User-selected benchmark instruments (e.g. OMXH25, MSCI World ETF); compare period return |
| **Report PDF export** | Server-side HTML→PDF (e.g. Puppeteer) or `@react-pdf/renderer` from same JSON |
| **Report CSV export** | Holdings/positions tables |
| **Dashboard customization** | Widget visibility/order in user preferences JSON |
| **Dark/light theme toggle** | Tailwind `dark:` + user preference |
| **Markets browse** | Curated lists (top movers) beyond search |
| **Manual composition CSV import** | When API misses Finnish funds |
| **Since-purchase chart overlay** | Vertical line at first buy date |

---

## 8. Future (out of thesis scope)

Explicitly defer to avoid scope death:

- Nordnet API / live broker sync
- Automated trading, rebalancing suggestions
- AI / sentiment / prediction
- News feed as a major feature
- Browser push, Telegram, Discord (stubs OK)
- True real-time Nordic WebSocket quotes
- Multi-user SaaS / public hosting with redistribution
- Corporate actions (splits/dividends) automation
- Tax reporting (FIFO/VAP for Finnish tax)
- Native mobile apps

---

## 9. Frontend architecture

### Stack (aligned with your experience)

| Layer | Choice | Rationale |
| --- | --- | --- |
| Framework | **React 18+** | Your experience |
| Build | **Vite** | Fast dev, simple deploy |
| Language | **TypeScript** | Shared types with API |
| Routing | **React Router v6** | Standard, no meta-framework needed |
| Styling | **Tailwind CSS** | Responsive utility-first |
| Components | **shadcn/ui** | Accessible primitives (Button, Dialog, Table, Tabs, Sheet) |
| Data fetching | **TanStack Query** | Cache, loading/error states, refetch rules |
| Forms | **React Hook Form + Zod** | Transaction/alert forms |
| Charts | **Recharts** or **Lightweight Charts** | Recharts for dashboard pies/bars; Lightweight Charts for instrument price (optional split) |
| Tables | **TanStack Table** | Sortable portfolio/composition/report tables |
| Dates | **date-fns** + **date-fns-tz** | Display in `Europe/Helsinki` |
| Icons | **lucide-react** | Pairs with shadcn |

**Do not add:** Redux (Query + small React context enough), Next.js (unnecessary for SPA + separate API), three chart libraries.

### App structure

```text
apps/web/src/
  app/                 # providers, router, layout shell
  pages/
    DashboardPage.tsx
    PortfolioPage.tsx
    WatchlistPage.tsx
    MarketsPage.tsx
    InstrumentDetailPage.tsx
    ReportsPage.tsx
    ReportDetailPage.tsx
    AlertsPage.tsx
    SettingsPage.tsx
    auth/
  features/            # feature folders co-locate hooks + components
    portfolio/
    watchlist/
    instruments/
    reports/
    alerts/
  components/ui/       # shadcn
  api/                 # typed fetch client (openapi or hand-rolled)
  lib/                 # formatMoney, formatPct, colours for gain/loss
```

### UX / design rules

- **Information hierarchy:** hero metrics → charts → tables → detail drawers
- **Gain/loss:** green/red + ▲/▼ + signed numbers; not colour alone
- **Loading:** skeleton cards on dashboard; chart skeleton on detail
- **Empty states:** actionable (“Search markets to add your first holding”)
- **Error/stale:** banner when quote older than expected (“Last updated Fri 22 Aug, 18:30 EET — market closed”)
- **Mobile:** collapsible nav (Sheet); tables scroll horizontally or card layout on small screens

### API contract

Frontend consumes **DTOs** only — never provider-shaped JSON.  
Shared types optional via `packages/shared` workspace package.

Example dashboard DTO:

```ts
interface DashboardDto {
  asOf: string;
  portfolio: { valueEur: string; dayPlEur: string; dayPlPct: string; totalPlEur: string; totalReturnPct: string };
  allocation: { label: string; valueEur: string; pct: string }[];
  bestWorst: { best: PositionSummary; worst: PositionSummary };
  watchlist: WatchlistRow[];
  recentAlerts: AlertExecutionSummary[];
  latestReport: { id: string; date: string; type: 'daily' } | null;
}
```

### State management split

| State | Where |
| --- | --- |
| Server data (portfolio, quotes) | TanStack Query |
| Auth session | Context + `/me` query |
| Theme preference | localStorage + Settings API |
| Form drafts | React Hook Form local state |
| Report viewing | Query by report ID — immutable, long staleTime |

---

## 10. Backend architecture

### Pattern: modular monolith + worker

One NestJS codebase, two entrypoints:

- `main.ts` — HTTP API for SPA
- `worker.ts` — BullMQ processors (ingest, reports, alerts, notifications)

### Module map

| Module | Responsibility |
| --- | --- |
| `Auth` | Sessions, guards |
| `Users` | Profile, preferences |
| `Instruments` | Catalog, search orchestration |
| `MarketData` | Provider port, rate limiter, mappers |
| `Fx` | ECB adapter |
| `Watchlist` | User ↔ instrument |
| `Portfolio` | Transactions, positions, snapshots |
| `Compositions` | Fetch + snapshot constituents |
| `Reports` | `ReportService` + generators |
| `Alerts` | CRUD + engine |
| `Notifications` | Outbox + channels |
| `Calendar` | Exchange sessions, holidays |
| `Dashboard` | Read-model aggregator |

**Dependency rule:** Domain modules depend on **ports**, not EODHD SDK. `Portfolio` never sends email. `Reports` never calls HTTP to vendor.

### Domain events (in-process + queue)

After successful writes:

- `QuotesSynced` { exchange, marketDate }
- `CompositionSynced` { instrumentId, asOfDate }
- `PortfolioSnapshotCreated` { portfolioId, date }
- `ReportGenerated` { reportId, type, periodKey }
- `AlertFired` { executionId }

Subscribers enqueue alert evaluation, report generation, notification drain.

### API style

REST, JSON, cookie auth, `/api/v1/...`.  
No GraphQL (unnecessary for solo scope).

OpenAPI spec generated from Nest decorators — optional but helps frontend types.

---

## 11. Database architecture

PostgreSQL 16+. Prisma ORM. Migrations in repo.

### Money and time

- Prices/amounts: `NUMERIC(18,8)`; quantities: `NUMERIC(18,6)`
- Instants: `timestamptz` (UTC)
- Market/report dates: `date` in relevant timezone context
- Never use `float` for money

### Entity groups

**Identity & auth:** `users`, `sessions`, `user_preferences` (theme, dashboard_layout jsonb, notification toggles)

**Reference:** `exchanges`, `currencies`, `instruments` (unique `provider + provider_symbol`), `exchange_holidays`

**Market data:** `instrument_quotes`, `price_bars`, `fx_rates`, `composition_snapshots`, `composition_constituents`

**User portfolio:** `portfolios`, `transactions` (buy/sell; extended: deposit/withdrawal), `portfolio_snapshots`, `position_snapshots` (optional normalized; or embed in portfolio_snapshot jsonb for v1)

**Alerts & notifications:** `alerts`, `alert_executions`, `notifications`, `notification_outbox`

**Reports:** `reports` — the immutable document store

```sql
-- reports (conceptual)
id, user_id, portfolio_id,
type enum('daily','weekly','monthly','quarterly','annual'),
period_key text,          -- '2026-08-23' | '2026-W34' | '2026-08' | '2026-Q3' | '2026'
period_start date, period_end date,
status enum('complete','partial','failed'),
content jsonb NOT NULL,   -- full ReportDocument v1
content_version int,      -- schema version for forward compatibility
generated_at timestamptz,
inputs_hash text,         -- hash of snapshot IDs used
unique(user_id, portfolio_id, type, period_key)
```

**Benchmarks (extended):** `user_benchmarks` (instrument_id list)

### Indexing

- `(instrument_id, market_date DESC)` on quotes/bars
- `(user_id, type, period_key)` on reports
- `(portfolio_id, snapshot_date)` on portfolio_snapshots
- `(alert_id, market_date)` on alert_executions

---

## 12. Market-data architecture

See [DATA_PROVIDERS.md](./DATA_PROVIDERS.md) for vendor comparison.

### Primary: EODHD (pending probe)

- Tickers: `SYMBOL.EXCHANGE` (`NOKIA.HE`, `AAPL.US`, `IWDA.LSE`, `LUxxxx.EUFUND`)
- Paid: 100k API calls/day, 1000 req/min; fundamentals = 10 calls
- Student 50% discount on All-in-One (~$50/mo) — apply before subscribing

### FX: ECB EXR API

Daily EUR reference rates; free; no key.

### Identifier helper: OpenFIGI

ISIN → FIGI when user searches by ISIN.

### Ingestion jobs

| Job | Trigger | Scope |
| --- | --- | --- |
| `sync-eod-{exchange}` | After exchange close + buffer | User instruments on that exchange |
| `backfill-history` | On instrument add | 5y daily bars |
| `sync-composition` | Daily + on add | ETFs/funds/indexes user holds/watches |
| `sync-fx-ecb` | Daily ~16:30 Helsinki | Currencies in portfolio |

**Never** call vendor on HTTP request path. SPA reads `instrument_quotes` + `price_bars`.

### Quote quality model

```ts
type QuoteQuality = 'realtime' | 'delayed' | 'eod' | 'stale' | 'missing';
```

Every API DTO includes `asOf`, `quality`, `source`.

### Composition reality (unchanged)

US ETFs: usually good. UCITS: often top 10. Finnish mutual funds: often missing → manual CSV extended feature. OMX weights: may be members-only.

---

## 13. Portfolio calculation architecture

### Single calculation library

`packages/domain` or `apps/api/src/domain/portfolio/` — **pure functions**, zero I/O:

```text
applyTransactions(transactions[]) → PositionState[]
markToMarket(positions, quotes, fx) → PositionMetrics[]
aggregatePortfolio(metrics) → PortfolioMetrics
computePeriodReturn(snapshots, start, end) → PeriodMetrics
computeAllocation(metrics) → AllocationRow[]
```

Reports, dashboard, and API all call this library. **No duplicated formulas.**

### Cost basis

Default: **average cost** (keskihinta). Document in UI.

Multi-lot example (your NVIDIA case):

| Step | qty | cost basis total | avg |
| --- | ---: | ---: | ---: |
| Buy 4 @ €100 | 4 | €400 | €100 |
| Buy 2 @ €120 | 6 | €640 | €106.67 |

Unrealized P/L = `qty × last_price − cost_basis` in instrument currency → ECB → EUR.

### Historical values

**Nightly `portfolio_snapshots`:** reconstruct holdings at end of date D from all transactions with `traded_on ≤ D`, mark with bar/quote on D, convert FX for D.

Reports for period `[start, end]` read snapshots — they do **not** replay transactions at view time.

### Deposits / withdrawals (extended)

Add transaction types `deposit`, `withdrawal` (cash, in EUR). Period reports:

- `contributions` = sum deposits in period
- `investment_gain` = ending − starting − contributions + withdrawals

MVP can omit cash events; monthly report then shows “contributions: not tracked” or hides section.

---

## 14. Alert architecture

### Design choice

| Layer | Mechanism |
| --- | --- |
| Vendor data | Scheduled polling → DB |
| Alert evaluation | Event-driven on `QuotesSynced` + daily safety cron |
| Browser | Optional SSE later; not required |

### Alert model

```ts
interface Alert {
  scope: 'instrument' | 'portfolio' | 'constituent';
  condition: 'price_gte' | 'price_lte' | 'day_change_pct_gte' | 'day_change_pct_lte'
           | 'portfolio_day_pl_lte' | 'portfolio_day_pl_gte' | 'portfolio_day_pct_lte' | ...;
  threshold: number;
  instrumentId?: string;
  constituentInstrumentId?: string;
  cooldownSeconds: number;
  channels: ('in_app' | 'email')[];
  enabled: boolean;
}
```

### Evaluation pipeline

1. Load enabled alerts affected by updated instruments (or portfolio-level always on HE+US close).
2. Build `MarketContext` from DB only.
3. `evaluate(alert, ctx)` → pure result.
4. Insert `alert_executions` with unique `idempotency_key = hash(alertId, marketDate, condition)`.
5. On conflict → skip.
6. If fired and outside cooldown → create notification + outbox row.

### Frontend

Alerts page: table + create/edit dialog (React Hook Form).  
Execution history tab per alert.  
Clear copy: “Evaluated using closing prices; not real-time.”

---

## 15. Report architecture (daily → annual)

### ReportService (single entry)

```text
ReportService
  ├── generate(type, userId, portfolioId, periodKey): ReportDocument
  ├── scheduleDueReports(): void          # called by cron worker
  └── list / getById                       # for Reports page

DailyReportGenerator
WeeklyReportGenerator      # extended
MonthlyReportGenerator     # extended
QuarterlyReportGenerator   # extended
AnnualReportGenerator      # extended

ReportDocumentBuilder      # shared sections
PortfolioSectionBuilder
InvestmentsSectionBuilder
CompositionSectionBuilder
WatchlistSectionBuilder
SummarySectionBuilder
ChartsSectionBuilder       # extended (embed series in JSON)
```

Each generator:

1. Resolves `period_start`, `period_end`, `period_key` using **CalendarService** (exchange-aware last trading day).
2. Loads **snapshots** for start/end (and daily series for charts).
3. Calls shared `domain/portfolio` calculators.
4. Builds `ReportDocument` v1 JSON.
5. Persists to `reports` table (insert-only; no update of content).

### ReportDocument schema (versioned)

```ts
interface ReportDocument {
  version: 1;
  meta: { type, periodKey, periodStart, periodEnd, generatedAt, status, baseCurrency };
  portfolioSummary: { ... };
  investments: InvestmentRow[];
  compositionBreakdowns: CompositionBreakdown[];  // may be partial
  watchlist: WatchlistRow[];
  summary: { best, worst, largestContributor, largestLoss, notableMoves[] };
  charts?: { portfolioValueSeries?, allocationSeries? };  // extended
  benchmarks?: BenchmarkComparison[];                     // extended
  disclaimers: string[];
}
```

### Period definitions

| Type | period_key example | Generation trigger |
| --- | --- | --- |
| Daily | `2026-08-23` | After all required exchanges closed for that date (see below) |
| Weekly | `2026-W34` | Monday 07:00 Helsinki after prior week’s US close — **extended** |
| Monthly | `2026-08` | First business day of Sep, for Aug — **extended** |
| Quarterly | `2026-Q3` | First business day after quarter end — **extended** |
| Annual | `2026` | First business day of 2027 for year 2026 — **extended** |

### Daily report schedule (thesis-critical)

For report date **D** (the calendar date being summarised):

- **Europe-only portfolio:** can generate after `HE` close + ingest buffer (~20:00 Helsinki).
- **Mixed US + EU portfolio:** generate **~07:00 Helsinki on D+1** so US session D is included.

Worker logic:

```text
required_exchanges = exchanges(user held + watched instruments)
for each exchange in required_exchanges:
  wait until market_date D is closed AND quotes ingested for D
if all satisfied OR now > cutoff (23:00 Helsinki on D+1):
  generate report(status = complete | partial)
```

### Daily report content (matches your spec)

All sections from your requirement §9 — assembled by `ReportDocumentBuilder`, stored once.

### Monthly / quarterly / annual (extended)

Same builders, wider period, extra sections:

- Starting/ending portfolio value
- Period return % 
- Contributions/withdrawals (if cash transactions exist)
- Per-investment beginning/ending/gain
- Allocation change
- Benchmark comparison (if configured)
- Chart series embedded in JSON for frontend render + PDF

**Thesis note:** Implement **Daily** fully; implement **Monthly** as second generator to prove the architecture generalises — Q/Annual can be thin wrappers calling the same period math if time is short.

### Export (extended)

| Format | Approach |
| --- | --- |
| Web | React report view renders `ReportDocument` JSON |
| PDF | Server: Puppeteer print of `/reports/:id/print` route, or react-pdf template mirroring web |
| CSV | Export `investments` and `watchlist` arrays from JSON |

---

## 16. Report storage / snapshot strategy

**Rule:** A historical report is **immutable**. Viewing March’s monthly report in August shows March’s numbers, not recalculated values.

### What gets snapshotted

| Data | When | Stored in |
| --- | --- | --- |
| Full report payload | Generation | `reports.content` jsonb |
| Portfolio totals + positions | Daily (pre-report) | `portfolio_snapshots` |
| Per-instrument close | Daily ingest | `instrument_quotes`, `price_bars` |
| FX | Daily | `fx_rates` |
| Composition | On composition sync + copied into report | `composition_snapshots` + embedded copy in report JSON |
| Alert context | At evaluation | `alert_executions.observed_value` |

### inputs_hash

When generating, compute hash of:

`portfolio_snapshot_id @ end + quote ids + fx date + composition_snapshot_ids`

Store on `reports.inputs_hash` for audit (“this report used these inputs”).

### No retroactive edits

If a provider **corrects** a historical EOD price:

- Update `price_bars` / quotes for that date
- **Do not** rewrite existing `reports.content`
- Optional: mark report meta `superseded_by` if you add manual regeneration (v1: **no auto-regeneration**; user accepts immutability)

### Report history UI mapping

```text
GET /reports?year=2026&type=daily   → list by date
GET /reports/:id                    → ReportDocument JSON
GET /reports/tree?year=2026         → nested structure for sidebar
```

Frontend `ReportsPage` renders tree; `ReportDetailPage` renders sections from JSON.

---

## 17. Notification architecture

### Channels (adapter pattern)

```ts
interface NotificationChannel {
  id: 'in_app' | 'email' | 'web_push' | 'telegram';
  send(msg: NotificationMessage): Promise<SendResult>;
}
```

**Thesis-critical:** `in_app` + `email` (Resend/SMTP).

### Flow

1. Alert or report job creates `notifications` row + `notification_outbox` in one DB transaction.
2. `NotificationDrainWorker` sends email with retry/backoff.
3. `dedupe_key` prevents duplicate emails on retry.

### Frontend

Bell icon in header → drawer with unread list.  
Settings → email address verification toggle.  
Alerts page → per-alert channel checkboxes.

### Report email (extended)

Optional “email me daily report” — attaches link or HTML summary, not 5 MB of charts.

---

## 18. Authentication / security

- **Authn:** email + password, **Argon2id**, HTTP-only **Secure SameSite=Lax** session cookie
- **Authz:** every query `WHERE user_id = currentUser.id`
- **CSRF:** SameSite + optional CSRF token on mutating routes if SPA/API on same site via reverse proxy
- **Rate limits:** login 5/min/IP; search 30/min/user
- **Validation:** Zod/class-validator on all inputs; quantities > 0; dates reasonable
- **Headers:** Helmet, strict CORS in production
- **Secrets:** `.env`, never in frontend
- **Portfolio privacy:** positions are sensitive; no logging of holdings
- **GDPR:** delete-account wipes transactions, alerts, reports

---

## 19. Testing strategy

| Layer | Tool | Focus |
| --- | --- | --- |
| Domain unit | Vitest | `applyTransactions`, `markToMarket`, `evaluateAlert`, `buildDailyReport` |
| Report snapshot | Vitest | Given frozen snapshots → expected JSON; revision of quote does not change old report row |
| Integration | Vitest + Testcontainers PG | Prisma constraints, report unique keys, outbox |
| API | Supertest | Auth, user isolation, CRUD |
| Provider | Recorded fixtures | EODHD-shaped JSON → domain types |
| Frontend unit | Vitest + RTL | `formatPct`, report section render, empty states |
| E2E | Playwright | Login → search NVDA → add buy → dashboard shows value; open daily report |
| Alert replay | Worker test | Duplicate `QuotesSynced` → one execution |

**Financial golden files:** `fixtures/portfolio/nvidia-two-buys.json`, `fixtures/reports/daily-2026-08-23.json`

**Not in CI:** live EODHD calls.

---

## 20. Deployment architecture

### Local dev

```text
docker compose up postgres redis
apps/api:   npm run dev + npm run worker:dev
apps/web:   npm run dev  → Vite :5173
nginx optional: proxy /api → :3000
```

### Production (solo VPS — Hetzner/DO)

```text
[ Caddy or nginx ]  TLS
    ├── /      → static Vite build
    └── /api   → NestJS :3000
[ PostgreSQL managed or on VPS ]
[ Redis ]
[ worker systemd service same image as API, CMD worker.js ]
[ cron not needed — BullMQ repeatable jobs ]
```

Env: `DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, `EODHD_API_KEY`, `SMTP_*`

Backups: nightly `pg_dump` of portfolio + reports.

No Kubernetes.

---

## 21. External API / provider comparison

Full detail: **[DATA_PROVIDERS.md](./DATA_PROVIDERS.md)**.

| Provider | Role | Holdings | Nordic | Cost |
| --- | --- | --- | --- | --- |
| **EODHD** | **Primary** prices, search, fundamentals, composition | ETF + index (varies) | HE/ST/CO/OL, EUFUND | All-in-One ~$100/mo; 50% student |
| ECB | FX | — | — | Free |
| OpenFIGI | ISIN map | — | — | Free |
| Finnhub | Optional US news | US free; global $$$$ | Limited free | Free tier personal |
| Twelve Data | Fallback prices | Ultra only | Decent | Free 800/day |
| FMP | Reference | Ultimate ~$149 | Mixed | Display license issues |
| Yahoo/yfinance | **Forbidden** | — | — | ToS risk |

**Pre-implementation:** run probe checklist (§23 Phase 0) on *your* ISINs before paying.

---

## 22. Main technical risks

| Risk | Mitigation |
| --- | --- |
| Finnish fund holdings missing | Manual CSV adapter; honest UI |
| Report scope creep (5 report types + PDF) | Daily thesis-critical; others extended; shared ReportService from day 1 |
| Frontend underestimated | Frontend in MVP, not phase 3 |
| Immutable reports vs corrected vendor data | Document trade-off; no silent rewrite |
| Mixed timezone closes | CalendarService + partial reports |
| Personal EODHD license vs public demo | Private deploy; email vendor |
| Solo timeline | Strict MVP → thesis-critical → extended gate |

---

## 23. Development phases

### Phase 0 — Investigation (no product code)

EODHD probes on your instruments; student discount; licensing email.

### Phase 1 — Full-stack skeleton (**MVP start**)

Monorepo, Docker, NestJS, Prisma, React/Vite/Tailwind/shadcn, auth, layout + all routes (some stubbed).

### Phase 2 — Markets + watchlist (**MVP**)

Search UI, instrument detail (chart, periods), watchlist page, ingestion jobs, stale badges.

### Phase 3 — Portfolio (**MVP**)

Transaction forms, holdings table, NVIDIA two-lot math, dashboard metrics + allocation chart.

### Phase 4 — Ingestion hardening (**thesis prep**)

Calendars, retries, rate limiter, FX job, 5Y history.

### Phase 5 — Reports daily (**thesis-critical**)

`ReportService`, `DailyReportGenerator`, snapshots, scheduler, Reports page + detail view, immutability tests.

### Phase 6 — Alerts + notifications (**thesis-critical**)

Alerts page, engine, in-app + email, Playwright happy path.

### Phase 7 — Composition (**thesis-critical**)

Composition sync, instrument detail section, report breakdown section, degradation states.

### Phase 8 — Extended reports (if time)

Monthly generator + tree UI node; then Q/Annual; PDF export.

### Phase 9 — Polish + thesis freeze

Dark mode, dashboard widgets, E2E suite, no new features.

### Gate rule

Do not start Phase 8 until Phases 5–7 pass manual acceptance tests.

---

## 24. Recommended project folder structure

```text
/
  README.md
  docs/
    PROJECT_PLAN.md
    DATA_PROVIDERS.md
  docker-compose.yml
  package.json                    # npm workspaces
  packages/
    shared/                       # DTO types, ReportDocument schema, enums
    domain/                       # pure portfolio + alert + report math
  apps/
    api/
      src/
        main.ts
        worker.ts
        modules/
          auth/ users/ instruments/ market-data/ fx/ calendar/
          watchlist/ portfolio/ compositions/
          reports/
            report.service.ts
            generators/
              daily-report.generator.ts
              monthly-report.generator.ts   # extended
              ...
            builders/
          alerts/ notifications/ dashboard/
        prisma/
      test/
    web/
      src/
        app/ pages/ features/ components/ui/ api/ lib/
  infra/
    Caddyfile
    Dockerfile
```

---

## 25. Architecture diagram & recommended implementation order

### System diagram

```mermaid
flowchart TB
  subgraph Client["Browser — primary UI"]
    SPA[React SPA\nDashboard · Portfolio · Watchlist\nMarkets · Reports · Alerts · Settings]
  end

  subgraph Monolith["NestJS modular monolith"]
    API[HTTP API]
    RS[ReportService]
    AE[Alert engine]
    PC[Portfolio calculators]
    MD[MarketData adapter]
    CAL[CalendarService]
    NT[Notifications]
    WK[Worker / BullMQ]
  end

  subgraph Store
    PG[(PostgreSQL\nreports · snapshots · quotes)]
    RD[(Redis)]
  end

  subgraph External
    EOD[EODHD]
    ECB[ECB FX]
    MAIL[Email]
  end

  SPA <-->|REST JSON| API
  API --> RS
  API --> PC
  RS --> PC
  AE --> PC
  WK --> MD
  WK --> CAL
  WK --> RS
  WK --> AE
  MD --> EOD
  WK --> ECB
  AE --> NT
  RS --> NT
  NT --> MAIL
  API --> PG
  WK --> PG
  WK --> RD
```

### Report generation sequence

```mermaid
sequenceDiagram
  participant Cron as Scheduler
  participant W as Worker
  participant Cal as CalendarService
  participant DB as PostgreSQL
  participant RS as ReportService
  participant SPA as Reports page

  Cron->>W: CheckDueReports()
  W->>Cal: lastTradingDay(exchanges, period)
  Cal-->>W: period bounds
  W->>DB: load portfolio_snapshot, quotes, fx, compositions
  W->>RS: generate(daily, periodKey)
  RS-->>W: ReportDocument
  W->>DB: INSERT reports (immutable)
  Note over SPA: User opens /reports/2026-08-23
  SPA->>DB: GET report by id
  DB-->>SPA: stored JSON unchanged
```

### Recommended implementation order (strict)

1. Monorepo + Docker + auth + **full nav shell** (all routes)
2. **Markets search UI** + instrument API + EODHD/mock adapter
3. **Watchlist page** + detail page + chart + ingest quotes
4. **Portfolio page** + transactions + domain math tests
5. **Dashboard page** wired to real data
6. Calendar + resilient ingest
7. Portfolio daily snapshots
8. **ReportService + daily generator + Reports UI** ← thesis backbone
9. **Alerts page + engine + notifications**
10. **Composition UI + snapshots in reports**
11. Extended: monthly → quarterly → annual → PDF
12. Polish: theme, widgets, benchmarks

**Do not** build alerts before daily reports (reports prove snapshot pipeline).  
**Do not** build backend-only APIs without the matching page — frontend is co-equal every phase.

---

## Appendix A — Pre-implementation probe checklist

Run with free EODHD key (20 calls/day — budget carefully):

1. Search Nokia / ISIN `FI0009000681` — pick `NOKIA.HE`
2. Search a UCITS ETF you own (ISIN + Xetra/LSE tickers)
3. Search Finnish fund (e.g. Nordnet Suomi Indeksi `SE0005993102`)
4. EOD + fundamentals holdings for US ETF, UCITS ETF, OMX index, Finnish fund
5. Email EODHD: student discount + thesis demo URL licensing

Record JSON privately; decide All-in-One vs EOD-only + manual composition.

---

## Appendix B — Scope summary card

| Tier | Deliverable |
| --- | --- |
| **MVP** | Full website: auth, dashboard, portfolio, watchlist, markets search, instrument detail, settings; EOD ingest |
| **Thesis-critical** | Daily reports + history UI, snapshots, alerts, notifications, composition (degraded OK), calendar jobs |
| **Extended** | Weekly/monthly/quarterly/annual reports, PDF/CSV, cash flows, benchmarks, theme/custom dashboard |
| **Future** | Nordnet, news, push, realtime, SaaS |

This keeps the **website and daily reporting** inside the thesis core while longer horizon reports remain architecturally planned but schedulable only when daily is solid.
