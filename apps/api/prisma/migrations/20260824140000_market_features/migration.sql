-- AlterTable
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "notification_email" TEXT;
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "email_enabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE IF NOT EXISTS "exchanges" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "country" TEXT,
    CONSTRAINT "exchanges_pkey" PRIMARY KEY ("code")
);

CREATE TABLE IF NOT EXISTS "exchange_holidays" (
    "id" TEXT NOT NULL,
    "exchange_code" TEXT NOT NULL,
    "holiday_date" DATE NOT NULL,
    "name" TEXT,
    CONSTRAINT "exchange_holidays_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "instruments" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isin" TEXT,
    "type" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "exchange_code" TEXT NOT NULL,
    "country" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "instruments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "instrument_quotes" (
    "id" TEXT NOT NULL,
    "instrument_id" TEXT NOT NULL,
    "price" DECIMAL(18,8) NOT NULL,
    "previous_close" DECIMAL(18,8),
    "change_abs" DECIMAL(18,8),
    "change_pct" DECIMAL(18,8),
    "as_of" TIMESTAMP(3) NOT NULL,
    "quality" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "market_date" DATE NOT NULL,
    CONSTRAINT "instrument_quotes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "price_bars" (
    "id" TEXT NOT NULL,
    "instrument_id" TEXT NOT NULL,
    "bar_date" DATE NOT NULL,
    "open" DECIMAL(18,8) NOT NULL,
    "high" DECIMAL(18,8) NOT NULL,
    "low" DECIMAL(18,8) NOT NULL,
    "close" DECIMAL(18,8) NOT NULL,
    "volume" DECIMAL(24,4),
    CONSTRAINT "price_bars_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "fx_rates" (
    "id" TEXT NOT NULL,
    "quote_currency" TEXT NOT NULL,
    "rate" DECIMAL(18,8) NOT NULL,
    "rate_date" DATE NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'ECB',
    CONSTRAINT "fx_rates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "composition_snapshots" (
    "id" TEXT NOT NULL,
    "instrument_id" TEXT NOT NULL,
    "as_of_date" DATE NOT NULL,
    "status" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "composition_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "composition_constituents" (
    "id" TEXT NOT NULL,
    "snapshot_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ticker" TEXT,
    "weight_pct" DECIMAL(12,6),
    "currency" TEXT,
    CONSTRAINT "composition_constituents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "watchlist_items" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "instrument_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "watchlist_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "transactions" (
    "id" TEXT NOT NULL,
    "portfolio_id" TEXT NOT NULL,
    "instrument_id" TEXT,
    "type" TEXT NOT NULL,
    "quantity" DECIMAL(18,6) NOT NULL,
    "price" DECIMAL(18,8) NOT NULL,
    "fee" DECIMAL(18,8) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL,
    "traded_on" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "portfolio_snapshots" (
    "id" TEXT NOT NULL,
    "portfolio_id" TEXT NOT NULL,
    "snapshot_date" DATE NOT NULL,
    "value_eur" DECIMAL(18,8) NOT NULL,
    "positions" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "portfolio_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "reports" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "portfolio_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "period_key" TEXT NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "status" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "content_version" INTEGER NOT NULL DEFAULT 1,
    "inputs_hash" TEXT NOT NULL,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "alerts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "instrument_id" TEXT,
    "scope" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "threshold" DECIMAL(18,8) NOT NULL,
    "cooldown_seconds" INTEGER NOT NULL DEFAULT 86400,
    "channels" JSONB NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "alerts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "alert_executions" (
    "id" TEXT NOT NULL,
    "alert_id" TEXT NOT NULL,
    "market_date" DATE NOT NULL,
    "fired" BOOLEAN NOT NULL,
    "observed_value" DECIMAL(18,8),
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "alert_executions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "notification_outbox" (
    "id" TEXT NOT NULL,
    "notification_id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "dedupe_key" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "sent_at" TIMESTAMP(3),
    CONSTRAINT "notification_outbox_pkey" PRIMARY KEY ("id")
);

-- Indexes & constraints
CREATE UNIQUE INDEX IF NOT EXISTS "exchange_holidays_exchange_code_holiday_date_key" ON "exchange_holidays"("exchange_code", "holiday_date");
CREATE UNIQUE INDEX IF NOT EXISTS "instruments_provider_provider_symbol_key" ON "instruments"("provider", "provider_symbol");
CREATE INDEX IF NOT EXISTS "instruments_name_idx" ON "instruments"("name");
CREATE INDEX IF NOT EXISTS "instruments_isin_idx" ON "instruments"("isin");
CREATE UNIQUE INDEX IF NOT EXISTS "instrument_quotes_instrument_id_market_date_key" ON "instrument_quotes"("instrument_id", "market_date");
CREATE INDEX IF NOT EXISTS "instrument_quotes_instrument_id_market_date_idx" ON "instrument_quotes"("instrument_id", "market_date" DESC);
CREATE UNIQUE INDEX IF NOT EXISTS "price_bars_instrument_id_bar_date_key" ON "price_bars"("instrument_id", "bar_date");
CREATE INDEX IF NOT EXISTS "price_bars_instrument_id_bar_date_idx" ON "price_bars"("instrument_id", "bar_date" DESC);
CREATE UNIQUE INDEX IF NOT EXISTS "fx_rates_quote_currency_rate_date_key" ON "fx_rates"("quote_currency", "rate_date");
CREATE UNIQUE INDEX IF NOT EXISTS "composition_snapshots_instrument_id_as_of_date_key" ON "composition_snapshots"("instrument_id", "as_of_date");
CREATE UNIQUE INDEX IF NOT EXISTS "watchlist_items_user_id_instrument_id_key" ON "watchlist_items"("user_id", "instrument_id");
CREATE INDEX IF NOT EXISTS "transactions_portfolio_id_traded_on_idx" ON "transactions"("portfolio_id", "traded_on");
CREATE UNIQUE INDEX IF NOT EXISTS "portfolio_snapshots_portfolio_id_snapshot_date_key" ON "portfolio_snapshots"("portfolio_id", "snapshot_date");
CREATE UNIQUE INDEX IF NOT EXISTS "reports_user_id_portfolio_id_type_period_key_key" ON "reports"("user_id", "portfolio_id", "type", "period_key");
CREATE INDEX IF NOT EXISTS "reports_user_id_type_period_key_idx" ON "reports"("user_id", "type", "period_key");
CREATE INDEX IF NOT EXISTS "alerts_user_id_enabled_idx" ON "alerts"("user_id", "enabled");
CREATE UNIQUE INDEX IF NOT EXISTS "alert_executions_idempotency_key_key" ON "alert_executions"("idempotency_key");
CREATE INDEX IF NOT EXISTS "alert_executions_alert_id_market_date_idx" ON "alert_executions"("alert_id", "market_date");
CREATE INDEX IF NOT EXISTS "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at" DESC);
CREATE UNIQUE INDEX IF NOT EXISTS "notification_outbox_dedupe_key_key" ON "notification_outbox"("dedupe_key");

-- Foreign keys (ignore if exist)
DO $$ BEGIN
  ALTER TABLE "exchange_holidays" ADD CONSTRAINT "exchange_holidays_exchange_code_fkey" FOREIGN KEY ("exchange_code") REFERENCES "exchanges"("code") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "instruments" ADD CONSTRAINT "instruments_exchange_code_fkey" FOREIGN KEY ("exchange_code") REFERENCES "exchanges"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "instrument_quotes" ADD CONSTRAINT "instrument_quotes_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "price_bars" ADD CONSTRAINT "price_bars_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "composition_snapshots" ADD CONSTRAINT "composition_snapshots_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "composition_constituents" ADD CONSTRAINT "composition_constituents_snapshot_id_fkey" FOREIGN KEY ("snapshot_id") REFERENCES "composition_snapshots"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "watchlist_items" ADD CONSTRAINT "watchlist_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "watchlist_items" ADD CONSTRAINT "watchlist_items_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_portfolio_id_fkey" FOREIGN KEY ("portfolio_id") REFERENCES "portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "portfolio_snapshots" ADD CONSTRAINT "portfolio_snapshots_portfolio_id_fkey" FOREIGN KEY ("portfolio_id") REFERENCES "portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "reports" ADD CONSTRAINT "reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "reports" ADD CONSTRAINT "reports_portfolio_id_fkey" FOREIGN KEY ("portfolio_id") REFERENCES "portfolios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "alerts" ADD CONSTRAINT "alerts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "alerts" ADD CONSTRAINT "alerts_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "alert_executions" ADD CONSTRAINT "alert_executions_alert_id_fkey" FOREIGN KEY ("alert_id") REFERENCES "alerts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "notification_outbox" ADD CONSTRAINT "notification_outbox_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Seed common exchanges
INSERT INTO "exchanges" ("code", "name", "timezone", "country") VALUES
  ('US', 'USA', 'America/New_York', 'USA'),
  ('HE', 'Helsinki', 'Europe/Helsinki', 'Finland'),
  ('XETRA', 'Xetra', 'Europe/Berlin', 'Germany'),
  ('LSE', 'London Stock Exchange', 'Europe/London', 'UK'),
  ('ST', 'Stockholm', 'Europe/Stockholm', 'Sweden'),
  ('CO', 'Copenhagen', 'Europe/Copenhagen', 'Denmark'),
  ('OL', 'Oslo', 'Europe/Oslo', 'Norway'),
  ('INDX', 'Indexes', 'UTC', NULL),
  ('EUFUND', 'European Funds', 'Europe/Berlin', NULL),
  ('PA', 'Paris', 'Europe/Paris', 'France'),
  ('FUND', 'Funds (generic)', 'Europe/Helsinki', NULL)
ON CONFLICT ("code") DO NOTHING;

INSERT INTO "exchange_holidays" ("id", "exchange_code", "holiday_date", "name") VALUES
  ('hol-us-2026-0101', 'US', '2026-01-01', 'New Year'),
  ('hol-us-2026-1225', 'US', '2026-12-25', 'Christmas'),
  ('hol-he-2026-0101', 'HE', '2026-01-01', 'New Year'),
  ('hol-he-2026-1225', 'HE', '2026-12-25', 'Christmas'),
  ('hol-he-2026-1226', 'HE', '2026-12-26', 'Boxing Day')
ON CONFLICT ("id") DO NOTHING;
