-- TUITION WALLAH - Forgot Password 6-digit code (valid for 10 minutes)
-- Run this once on an existing database that was created before this feature.
-- On a fresh database, supabase_portal_migration.sql already includes these columns.

ALTER TABLE public.password_reset_requests ADD COLUMN IF NOT EXISTS code TEXT;
ALTER TABLE public.password_reset_requests ADD COLUMN IF NOT EXISTS code_expires_at TIMESTAMPTZ;
ALTER TABLE public.password_reset_requests ADD COLUMN IF NOT EXISTS code_attempts INTEGER NOT NULL DEFAULT 0;
