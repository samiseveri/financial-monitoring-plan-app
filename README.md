# Market Monitor

Personal financial monitoring and portfolio tracking web app.

**Phase 1 (done):** auth, app shell, settings, Ubuntu Docker deploy.  
Later phases: markets, portfolio, reports, alerts (see [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md)).

---

## Production (Ubuntu Server)

Full guide: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**

```bash
cd /opt/market-monitor
git pull
cp .env.production.example .env   # once — then edit secrets + WEB_ORIGIN
sudo docker-compose -f docker-compose.prod.yml up -d --build
# open http://YOUR_SERVER_IP:8080
```

No domain required — use your LAN IP and port `8080`.

---

## Local development

```bash
cp .env.example .env
npm install
npm run docker:up          # Postgres (Docker Desktop / Docker Engine)
npm run db:migrate
npm start                  # API :3000 + web :5173
```

Without Docker locally, point `DATABASE_URL` in `.env` at any Postgres (e.g. Neon).

| Command | Purpose |
| --- | --- |
| `npm start` | Dev API + web |
| `npm run db:migrate` | Apply migrations |
| `npm run docker:up` | Local Postgres |
| `npm run docker:prod:up` | Build/run production stack |

---

## Layout

```text
apps/api/                 NestJS API + Prisma + worker stub
apps/web/                 React SPA (Vite + Tailwind)
packages/shared/          Shared DTO types (Phase 2+)
packages/domain/          Portfolio math (Phase 3+)
infra/                    nginx, Caddy examples, Docker entrypoint
docs/                     Plan, providers, deployment
docker-compose.yml        Local Postgres
docker-compose.prod.yml   Production: web + api + postgres
```

## Docs

| Document | Description |
| --- | --- |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Ubuntu Server deploy |
| [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md) | Technical plan |
| [docs/DATA_PROVIDERS.md](docs/DATA_PROVIDERS.md) | Market-data API comparison |
