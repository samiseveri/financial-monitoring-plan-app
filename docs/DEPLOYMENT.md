# Deploy Market Monitor on Ubuntu Server

Run the app on the same PC as your portfolio site. By default it listens on **port 8080** (HTTP). No domain is required.

```text
LAN / browser
   │
   ▼
http://192.168.x.x:8080
   │
Docker Compose
   ├── web (nginx SPA + /api proxy)
   ├── api (NestJS)
   ├── worker (BullMQ jobs)
   ├── redis
   └── postgres
```

Optional later: put Caddy/nginx in front with HTTPS and a subdomain.

---

## Requirements

- Ubuntu Server 22.04+ (or similar)
- Docker + Compose (`docker compose` **or** `docker-compose`)
- ~1 GB free RAM, ~5 GB disk
- [EODHD](https://eodhistoricaldata.com) API key for live market data

---

## 1. Install Docker (if needed)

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

# If `docker compose` is missing, also:
# sudo apt install -y docker-compose

sudo usermod -aG docker "$USER"
# log out and back in, or use sudo for docker commands
```

---

## 2. Clone the repo

```bash
sudo mkdir -p /opt/market-monitor
sudo chown "$USER":"$USER" /opt/market-monitor
cd /opt/market-monitor
git clone https://github.com/samiseveri/financial-monitoring-plan-app.git .
```

---

## 3. Configure `.env`

```bash
cp .env.production.example .env
nano .env
```

```bash
hostname -I                  # use first LAN IP, e.g. 192.168.0.45
openssl rand -hex 24         # POSTGRES_PASSWORD
openssl rand -hex 32         # SESSION_SECRET
```

Example:

```env
POSTGRES_USER=market_monitor
POSTGRES_PASSWORD=<openssl-hex-24>
POSTGRES_DB=market_monitor
SESSION_SECRET=<openssl-hex-32>
WEB_ORIGIN=http://192.168.0.45:8080
HOST_BIND=0.0.0.0
EODHD_API_KEY=<your-eodhd-key>
MOCK_MARKET_DATA=false
```

`WEB_ORIGIN` must match the URL you type in the browser (no trailing slash).

Optional email alerts: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`.

---

## 4. Build and start

```bash
cd /opt/market-monitor
sudo docker-compose -f docker-compose.prod.yml up -d --build
# or: sudo docker compose -f docker-compose.prod.yml up -d --build
```

Check:

```bash
sudo docker-compose -f docker-compose.prod.yml ps
curl -s http://127.0.0.1:8080/api/v1/health
```

You should see **web**, **api**, **worker**, **redis**, and **postgres** healthy.

Open firewall if needed:

```bash
sudo ufw allow 8080/tcp
```

Open **http://YOUR_SERVER_IP:8080** → Register an account (no default user).

### EODHD smoke check

1. Markets → search `NVIDIA`
2. Add `NVDA.US` to watchlist
3. Confirm price + `asOf` appear (worker/API sync)

---

## 5. Optional: domain + HTTPS later

When you have a subdomain, set `WEB_ORIGIN=https://monitor.yourdomain.com`, `HOST_BIND=127.0.0.1`, rebuild, and reverse-proxy to `127.0.0.1:8080`.

**Caddy** (`infra/Caddyfile.example`):

```caddy
monitor.yourdomain.com {
	encode gzip
	reverse_proxy 127.0.0.1:8080
}
```

**nginx:** see `infra/nginx/site-proxy.example.conf`.

---

## Operations

| Task | Command |
| --- | --- |
| Logs | `sudo docker-compose -f docker-compose.prod.yml logs -f` |
| Worker logs | `sudo docker-compose -f docker-compose.prod.yml logs -f worker` |
| Restart | `sudo docker-compose -f docker-compose.prod.yml restart` |
| Stop | `sudo docker-compose -f docker-compose.prod.yml down` |
| Update | `git pull && sudo docker-compose -f docker-compose.prod.yml up -d --build` |

### Backup Postgres

```bash
sudo docker-compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U market_monitor market_monitor | gzip > ~/mm-backup-$(date +%F).sql.gz
```

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `unknown shorthand flag: 'f'` | Use `docker-compose` (hyphen) or install `docker-compose-plugin` |
| `Permission denied` on Docker socket | `sudo …` or add user to `docker` group and re-login |
| Login returns to login page | `WEB_ORIGIN` must be `http://…` (not https) for IP deploy; rebuild after pull |
| Empty quotes / search fails | Set `EODHD_API_KEY` and `MOCK_MARKET_DATA=false`; check worker logs |
| Redis / jobs not running | Ensure `redis` and `worker` containers are up |
| Page won’t load | `curl http://127.0.0.1:8080/api/v1/health`; `ufw allow 8080/tcp` |
| Portfolio site broken | Only add a new site/proxy; don’t overwrite existing config |

---

## Security (personal use)

- Strong `POSTGRES_PASSWORD` and `SESSION_SECRET`
- Prefer LAN-only access, or firewall 8080 to trusted IPs
- Keep `EODHD_API_KEY` private; never expose vendor URLs to the browser
- Regular `pg_dump` backups
