# Deploy Market Monitor on Ubuntu Server

This guide sets up the full stack (web + API + PostgreSQL + Redis) on the **same Ubuntu PC** that already hosts your portfolio site. The stack listens only on `127.0.0.1:8080`; your existing Caddy or nginx terminates HTTPS and reverse-proxies a subdomain to it.

```text
Internet
   │
   ▼
Your existing Caddy / nginx (ports 80/443)
   ├── your-portfolio.example.com  →  existing portfolio site
   └── monitor.example.com         →  127.0.0.1:8080  (Market Monitor)
                                         │
                    Docker Compose ──────┤
                                         ├── web (nginx SPA)
                                         ├── api (NestJS)
                                         ├── postgres
                                         └── redis
```

---

## Requirements

- Ubuntu Server 22.04 or 24.04 (or similar)
- Docker Engine + Docker Compose plugin
- Either: the server’s public/LAN **IP** (no domain needed), **or** a subdomain later
- ~1–2 GB free RAM, ~5 GB free disk to start

---

## 1. Install Docker (if not already installed)

```bash
sudo apt update
sudo apt install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# Optional: run docker without sudo
sudo usermod -aG docker "$USER"
# log out and back in after this
```

Verify:

```bash
docker --version
docker compose version
```

---

## 2. Clone the repository

```bash
sudo mkdir -p /opt/market-monitor
sudo chown "$USER":"$USER" /opt/market-monitor
cd /opt/market-monitor

git clone https://github.com/samiseveri/financial-monitoring-plan-app.git .
# or: git clone <your-fork-url> .
```

Use the branch you want to deploy (e.g. `main` or `cursor/phase-1-skeleton-auth` until merged):

```bash
git checkout main
# git pull
```

---

## 3. Configure environment

```bash
cp .env.production.example .env
nano .env   # or vim / micro
```

Set at least:

| Variable | Example | Notes |
| --- | --- | --- |
| `POSTGRES_PASSWORD` | long random string | Database password |
| `SESSION_SECRET` | output of `openssl rand -hex 32` | Cookie signing |
| `WEB_ORIGIN` | `http://203.0.113.10:8080` | Must match the URL you open in the browser |

### No domain (IP + port) — recommended for personal use

```env
POSTGRES_USER=market_monitor
POSTGRES_PASSWORD=paste-openssl-rand-hex-24
POSTGRES_DB=market_monitor
SESSION_SECRET=paste-openssl-rand-hex-32
WEB_ORIGIN=http://YOUR_SERVER_IP:8080
HOST_BIND=0.0.0.0
MOCK_MARKET_DATA=true
```

Replace `YOUR_SERVER_IP` with the real IP (find with `hostname -I` or your router/VPS panel).

Generate secrets:

```bash
openssl rand -hex 24   # for POSTGRES_PASSWORD
openssl rand -hex 32   # for SESSION_SECRET
```

Leave `MOCK_MARKET_DATA=true` until you have an EODHD key.

Open the firewall for port 8080 if you access from outside the LAN:

```bash
sudo ufw allow 8080/tcp
sudo ufw status
```

Then open `http://YOUR_SERVER_IP:8080` in the browser. **Skip section 5** (reverse proxy) until you get a domain.

### Optional later: subdomain

If you add DNS later, change `WEB_ORIGIN` to `https://monitor.yourdomain.com`, set `HOST_BIND=127.0.0.1`, and follow section 5.

---

## 4. Build and start

```bash
cd /opt/market-monitor
docker compose -f docker-compose.prod.yml up -d --build
```

First build takes several minutes. Check status:

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f api
```

You should see migrations applied and `API listening on http://0.0.0.0:3000`.

Test locally on the server:

```bash
curl -s http://127.0.0.1:8080/api/v1/health
# → {"status":"ok",...}
```

---

## 5. Point your existing reverse proxy at the app

### Option A — Caddy (recommended if you already use Caddy)

Add to your Caddyfile (see also `infra/Caddyfile.example`):

```caddy
monitor.yourdomain.com {
	encode gzip
	reverse_proxy 127.0.0.1:8080
}
```

Reload:

```bash
sudo caddy reload --config /etc/caddy/Caddyfile
# or: sudo systemctl reload caddy
```

Caddy will obtain a Let's Encrypt certificate automatically if DNS points here.

### Option B — nginx

1. Copy `infra/nginx/site-proxy.example.conf` to `/etc/nginx/sites-available/market-monitor`
2. Edit `server_name` and SSL paths
3. Enable and reload:

```bash
sudo ln -s /etc/nginx/sites-available/market-monitor /etc/nginx/sites-enabled/
sudo certbot --nginx -d monitor.yourdomain.com   # if using Certbot
sudo nginx -t && sudo systemctl reload nginx
```

---

## 6. First login

1. Open `https://monitor.yourdomain.com`
2. Click **Register** — create your account (no default user)
3. Confirm you land on the Dashboard

---

## Day-to-day operations

| Task | Command |
| --- | --- |
| View logs | `docker compose -f docker-compose.prod.yml logs -f` |
| Restart | `docker compose -f docker-compose.prod.yml restart` |
| Stop | `docker compose -f docker-compose.prod.yml down` |
| Update & redeploy | `git pull && docker compose -f docker-compose.prod.yml up -d --build` |
| DB backup | See below |

### Backup PostgreSQL

```bash
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U market_monitor market_monitor | gzip > ~/mm-backup-$(date +%F).sql.gz
```

Restore (careful — overwrites data):

```bash
gunzip -c ~/mm-backup-YYYY-MM-DD.sql.gz | \
  docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -U market_monitor market_monitor
```

Schedule nightly backups with cron if you rely on this DB.

---

## Using Neon instead of local Postgres (optional)

If you prefer to keep using Neon:

1. In `.env`, you still need compose for api/web/redis — either keep a dummy postgres unused, or edit `docker-compose.prod.yml` to remove the `postgres` service and set `DATABASE_URL` directly on `api`.
2. Simpler for Phase 1: **use the bundled Postgres on the server** and stop relying on Neon for production.

---

## Firewall notes

- Do **not** open port `8080` to the internet if Caddy/nginx already handles 443.
- PostgreSQL and Redis are not published to the host network in production compose — only reachable inside Docker.
- Keep `ufw` allowing `22`, `80`, `443` as you already do for the portfolio site.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `502 Bad Gateway` | App not up: `docker compose -f docker-compose.prod.yml ps` and check `api` / `web` logs |
| Register fails / cookies | `WEB_ORIGIN` must be exactly `https://your-subdomain` (no trailing slash) |
| Build fails on `argon2` | Ensure Docker build has network; rebuild with `--no-cache` |
| Migrations fail | Check `POSTGRES_PASSWORD` matches; `docker compose ... logs api` |
| Portfolio site broken | You only added a **new** site block — do not overwrite the existing portfolio config |

---

## Security checklist (personal use)

- [ ] Strong `POSTGRES_PASSWORD` and `SESSION_SECRET`
- [ ] HTTPS via Caddy/nginx
- [ ] App not exposed publicly without auth (register is open — only create accounts you trust, or restrict by firewall/VPN later)
- [ ] EODHD personal license: private use only; do not turn this into a public multi-user SaaS
- [ ] Regular `pg_dump` backups
