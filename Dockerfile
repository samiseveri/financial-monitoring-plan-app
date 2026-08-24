# syntax=docker/dockerfile:1

FROM node:20-bookworm-slim AS deps
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
COPY packages/domain/package.json ./packages/domain/

RUN npm ci

FROM deps AS build
WORKDIR /app

COPY packages/shared ./packages/shared
COPY packages/domain ./packages/domain
COPY apps/api ./apps/api
COPY apps/web ./apps/web

# prisma generate needs a URL; it is not used to connect during build
ENV DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build

RUN npm run build --workspace @market-monitor/shared \
 && npm run build --workspace @market-monitor/domain \
 && cd apps/api && npx prisma generate && cd ../.. \
 && npm run build --workspace @market-monitor/api \
 && npm run build --workspace @market-monitor/web

# --- API ---
FROM node:20-bookworm-slim AS api
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV API_PORT=3000

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/
COPY packages/domain/package.json ./packages/domain/

RUN npm ci --omit=dev --workspace=@market-monitor/api \
    --workspace=@market-monitor/shared \
    --workspace=@market-monitor/domain \
    --include-workspace-root \
 && npm install prisma@6.19.3 --no-save

COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/packages/domain/dist ./packages/domain/dist
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/prisma ./apps/api/prisma
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/@prisma/client ./node_modules/@prisma/client

COPY infra/docker/api-entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh \
 && sed -i 's/\r$//' /entrypoint.sh

WORKDIR /app/apps/api
EXPOSE 3000
ENTRYPOINT ["/entrypoint.sh"]
CMD ["node", "dist/main.js"]

# --- Web ---
FROM nginx:1.27-alpine AS web
COPY infra/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
