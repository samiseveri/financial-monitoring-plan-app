# Market Monitor

Personal financial monitoring and portfolio tracking — React SPA + NestJS + PostgreSQL + Redis/BullMQ + EODHD.

## Features

- Real instrument search (stocks, ETFs, funds, indexes) via **EODHD**
- Watchlist, portfolio transactions (multi-lot avg cost), dashboard
- Instrument detail with EOD charts and composition (when provider supplies it)
- Alerts + in-app/email notifications
- Daily / monthly / quarterly / annual **immutable** reports + CSV / print-PDF
- Scheduled worker jobs (quotes, FX, reports, alerts)

Missing provider data is shown as **unavailable** — never invented.

## Local development

```bash
cp .env.example .env
# set EODHD_API_KEY and MOCK_MARKET_DATA=false for live data
npm install
npm run docker:up          # Postgres + Redis
npm run db:migrate
npm run dev:api            # terminal 1
npm run dev:worker         # terminal 2
npm run dev:web            # terminal 3
```

Or `npm start` for API+web (still start worker separately for schedules).

## Production (Ubuntu)

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

```bash
cd /opt/market-monitor
cp .env.production.example .env
# set POSTGRES_PASSWORD, SESSION_SECRET, WEB_ORIGIN, EODHD_API_KEY, MOCK_MARKET_DATA=false
sudo docker-compose -f docker-compose.prod.yml up -d --build
# open http://YOUR_SERVER_IP:8080
```

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres (local) |
| `REDIS_URL` | BullMQ |
| `SESSION_SECRET` | Cookie signing |
| `WEB_ORIGIN` | CORS + cookie Secure detection |
| `EODHD_API_KEY` | Market data |
| `MOCK_MARKET_DATA` | `true` = offline fixture adapter |
| `SMTP_*` / `EMAIL_FROM` | Optional email alerts |

## Docs

- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md)
- [docs/DATA_PROVIDERS.md](docs/DATA_PROVIDERS.md)

## Tests

```bash
npm test   # domain portfolio / alert / period math
```
