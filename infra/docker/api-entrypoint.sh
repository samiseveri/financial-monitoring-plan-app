#!/bin/sh
set -e

echo "Waiting for database..."
i=0
until node -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.\$connect()
  .then(() => p.\$disconnect())
  .then(() => process.exit(0))
  .catch((e) => { console.error(e.message); process.exit(1); });
"; do
  i=$((i + 1))
  if [ "$i" -ge 30 ]; then
    echo "Database not ready after 30 attempts"
    exit 1
  fi
  echo "  retry $i/30..."
  sleep 2
done

echo "Applying migrations..."
cd /app/apps/api
npx prisma migrate deploy

echo "Starting API..."
exec "$@"
