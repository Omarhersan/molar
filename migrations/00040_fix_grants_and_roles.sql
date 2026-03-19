-- Fix missing GRANT permissions for Supabase roles
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated, service_role;

-- Add new roles to enum (owner, admin)
ALTER TYPE rol_usuario ADD VALUE IF NOT EXISTS 'owner';
ALTER TYPE rol_usuario ADD VALUE IF NOT EXISTS 'admin';

-- Make password_hash nullable (auth managed by Supabase Auth, not local hashes)
ALTER TABLE public.usuarios ALTER COLUMN password_hash SET DEFAULT 'MANAGED_BY_SUPABASE_AUTH';
ALTER TABLE public.usuarios ALTER COLUMN password_hash DROP NOT NULL;
