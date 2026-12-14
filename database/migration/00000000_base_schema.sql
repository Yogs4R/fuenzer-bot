-- Migration: 00000000_base_schema.sql
-- Description: Base tables that older installs created by hand from the README.
-- Idempotent: safe on a database where some of these tables already exist (nothing is dropped or reset).
-- An existing install records this file without running it: fuenzer-bot db migrate --baseline

-- command_logs: command usage history for statistics
CREATE TABLE IF NOT EXISTS command_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    platform TEXT NOT NULL,
    command TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- user_preferences: active AI model per user (language is added by 20261023)
CREATE TABLE IF NOT EXISTS user_preferences (
    user_id TEXT PRIMARY KEY,
    platform TEXT,
    active_model TEXT DEFAULT 'openai/gpt-oss-120b',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ai_logs: AI interactions with model and token usage
CREATE TABLE IF NOT EXISTS ai_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    platform TEXT NOT NULL,
    model TEXT NOT NULL,
    prompt TEXT,
    input_tokens INT,
    output_tokens INT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- api_quotas: usage of third-party API quotas (removebg, html2img, cloudconvert)
CREATE TABLE IF NOT EXISTS api_quotas (
    service TEXT PRIMARY KEY,
    usage INTEGER DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    "limit" INTEGER DEFAULT 50
);

-- Rows are also created on first use; existing rows (live limits and usage) are never changed.
INSERT INTO api_quotas (service, "limit") VALUES
    ('removebg', 50),
    ('html2img', 50),
    ('cloudconvert', 10)
ON CONFLICT (service) DO NOTHING;

-- finance: income and expense records
CREATE TABLE IF NOT EXISTS finance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT,
    amount BIGINT,
    type TEXT,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    platform TEXT,
    updated_at TIMESTAMPTZ
);

-- reminders: one-time and looping reminders (trigger_time in epoch milliseconds)
CREATE TABLE IF NOT EXISTS reminders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    message TEXT NOT NULL,
    trigger_time BIGINT NOT NULL,
    is_loop BOOLEAN DEFAULT FALSE,
    loop_interval BIGINT
);

-- The bot uses the Supabase secret key, which bypasses RLS; RLS keeps the public API closed.
ALTER TABLE command_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_quotas ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
