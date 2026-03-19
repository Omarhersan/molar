-- =============================================================================
-- Molar Integration Test Seed Data
-- =============================================================================
-- 2 organizations, 3 users, 4 patients, treatments, payments, etc.
-- Deterministic UUIDs for easy reference in tests.

-- Clean slate
TRUNCATE auth.users CASCADE;
TRUNCATE public.organizations CASCADE;

-- =============================================================================
-- Organizations
-- =============================================================================
INSERT INTO public.organizations (id, name, slug, plan) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Clinica Norte', 'clinica-norte', 'pro'),
  ('22222222-2222-2222-2222-222222222222', 'Clinica Sur', 'clinica-sur', 'pro');

-- =============================================================================
-- Auth users (Supabase GoTrue)
-- IDs must match usuarios.id for current_user_org_id() to work
-- =============================================================================
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, confirmation_token,
  email_change, email_change_token_new, email_change_token_current,
  phone_change, phone_change_token, reauthentication_token,
  email_change_confirm_status, recovery_token
) VALUES
  ('00000000-0000-0000-0000-000000000000', 'aa000000-0000-0000-0000-000000000001',
   'authenticated', 'authenticated', 'admin@norte.test',
   crypt('password123', gen_salt('bf')),
   now(), now(), now(),
   '{"provider":"email","providers":["email"]}', '{}', '',
   '', '', '', '', '', '', 0, ''),
  ('00000000-0000-0000-0000-000000000000', 'bb000000-0000-0000-0000-000000000001',
   'authenticated', 'authenticated', 'admin@sur.test',
   crypt('password123', gen_salt('bf')),
   now(), now(), now(),
   '{"provider":"email","providers":["email"]}', '{}', '',
   '', '', '', '', '', '', 0, ''),
  ('00000000-0000-0000-0000-000000000000', 'dd000000-0000-0000-0000-000000000001',
   'authenticated', 'authenticated', 'doctor@norte.test',
   crypt('password123', gen_salt('bf')),
   now(), now(), now(),
   '{"provider":"email","providers":["email"]}', '{}', '',
   '', '', '', '', '', '', 0, '');

INSERT INTO auth.identities (
  id, user_id, identity_data, provider, provider_id,
  last_sign_in_at, created_at, updated_at
) VALUES
  (gen_random_uuid(), 'aa000000-0000-0000-0000-000000000001',
   '{"sub":"aa000000-0000-0000-0000-000000000001","email":"admin@norte.test"}',
   'email', 'aa000000-0000-0000-0000-000000000001', now(), now(), now()),
  (gen_random_uuid(), 'bb000000-0000-0000-0000-000000000001',
   '{"sub":"bb000000-0000-0000-0000-000000000001","email":"admin@sur.test"}',
   'email', 'bb000000-0000-0000-0000-000000000001', now(), now(), now()),
  (gen_random_uuid(), 'dd000000-0000-0000-0000-000000000001',
   '{"sub":"dd000000-0000-0000-0000-000000000001","email":"doctor@norte.test"}',
   'email', 'dd000000-0000-0000-0000-000000000001', now(), now(), now());

-- =============================================================================
-- Usuarios (linked to auth.users by same UUID)
-- =============================================================================
INSERT INTO public.usuarios (id, organization_id, nombre, apellidos, email, rol, estado) VALUES
  ('aa000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Admin', 'Norte', 'admin@norte.test', 'admin', 'activo'),
  ('bb000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   'Admin', 'Sur', 'admin@sur.test', 'admin', 'activo'),
  ('dd000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Doctor', 'Garcia', 'doctor@norte.test', 'doctor', 'activo');

-- Set org owners
UPDATE public.organizations SET owner_id = 'aa000000-0000-0000-0000-000000000001'
WHERE id = '11111111-1111-1111-1111-111111111111';
UPDATE public.organizations SET owner_id = 'bb000000-0000-0000-0000-000000000001'
WHERE id = '22222222-2222-2222-2222-222222222222';

-- =============================================================================
-- Pacientes (2 per org)
-- =============================================================================
INSERT INTO public.pacientes (id, organization_id, expediente, nombre, apellidos, telefono_principal, datos_confirmados) VALUES
  ('aaa00000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'EXP-N001', 'Maria', 'Gonzalez Lopez', '9511234567', false),
  ('aaa00000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111',
   'EXP-N002', 'Juan', 'Perez Ruiz', '9519876543', true),
  ('bbb00000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   'EXP-S001', 'Ana', 'Martinez Diaz', '9511112233', false),
  ('bbb00000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222',
   'EXP-S002', 'Carlos', 'Ramirez Vega', '9514445566', false);

-- =============================================================================
-- Catalogo de tratamientos (1 per org)
-- =============================================================================
INSERT INTO public.catalogo_tratamientos (id, organization_id, codigo, nombre, duracion, precio) VALUES
  ('cca00000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'ORTO-001', 'Ortodoncia Convencional', 30, 15000),
  ('ccb00000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   'ORTO-001', 'Ortodoncia Basica', 30, 12000);

-- =============================================================================
-- Tratamientos
-- =============================================================================
INSERT INTO public.tratamientos (
  id, organization_id, codigo, nombre, paciente_id, doctor_id,
  estado, costo_total, pagado, saldo_pendiente
) VALUES
  ('fade0000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'T-001', 'Ortodoncia Maria', 'aaa00000-0000-0000-0000-000000000001',
   'dd000000-0000-0000-0000-000000000001', 'en_progreso', 10000, 3000, 7000),
  ('fade0000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222',
   'T-001', 'Ortodoncia Ana', 'bbb00000-0000-0000-0000-000000000001',
   'bb000000-0000-0000-0000-000000000001', 'pendiente', 12000, 0, 12000);

-- =============================================================================
-- Consultas (1 in org_a for FK join tests)
-- =============================================================================
INSERT INTO public.consultas (
  id, organization_id, paciente_id, doctor_id, tratamiento_id,
  catalogo_tratamiento_id, fecha, hora_inicio, hora_fin, estado
) VALUES
  ('ccc00000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaa00000-0000-0000-0000-000000000001', 'dd000000-0000-0000-0000-000000000001',
   'fade0000-0000-0000-0000-000000000001', 'cca00000-0000-0000-0000-000000000001',
   '2026-03-20', '10:00', '10:30', 'programada');

-- =============================================================================
-- Etapas (1 in org_a treatment)
-- =============================================================================
INSERT INTO public.etapas (
  id, tratamiento_id, numero_etapa, nombre, estado, organization_id
) VALUES
  ('eea00000-0000-0000-0000-000000000001', 'fade0000-0000-0000-0000-000000000001',
   1, 'Colocacion de brackets', 'completada', '11111111-1111-1111-1111-111111111111');

-- =============================================================================
-- Evoluciones (1 in org_a)
-- =============================================================================
INSERT INTO public.evoluciones (
  id, tratamiento_id, etapa_id, doctor_id, fecha, hora,
  procedimiento_realizado, observaciones, paciente_id, organization_id
) VALUES
  ('face0000-0000-0000-0000-000000000001', 'fade0000-0000-0000-0000-000000000001',
   'eea00000-0000-0000-0000-000000000001', 'dd000000-0000-0000-0000-000000000001',
   '2026-03-15', '10:00', 'Colocacion de brackets superiores',
   'Sin complicaciones', 'aaa00000-0000-0000-0000-000000000001',
   '11111111-1111-1111-1111-111111111111');

-- =============================================================================
-- Pagos (1 in org_a for balance tests)
-- =============================================================================
INSERT INTO public.pagos (
  id, organization_id, paciente_id, tratamiento_id, monto,
  metodo_pago, registrado_por_usuario_id
) VALUES
  ('bade0000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaa00000-0000-0000-0000-000000000001', 'fade0000-0000-0000-0000-000000000001',
   3000, 'efectivo', 'aa000000-0000-0000-0000-000000000001');

-- =============================================================================
-- Pago items (1 for pago_a1)
-- =============================================================================
INSERT INTO public.pago_items (id, pago_id, concepto, cantidad, monto_unitario) VALUES
  ('bade0000-0000-0000-0000-000000000011', 'bade0000-0000-0000-0000-000000000001',
   'Mensualidad marzo', 1, 3000);

-- =============================================================================
-- Cargos (1 in org_a)
-- =============================================================================
INSERT INTO public.cargos (
  id, organization_id, paciente_id, tratamiento_id, concepto,
  monto_unitario, monto_total
) VALUES
  ('cafe0000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaa00000-0000-0000-0000-000000000001', 'fade0000-0000-0000-0000-000000000001',
   'Brackets metalicos', 10000, 10000);

-- =============================================================================
-- Presupuestos (1 in org_a)
-- =============================================================================
INSERT INTO public.presupuestos (
  id, organization_id, paciente_id, titulo, monto_total, tratamiento_id
) VALUES
  ('dace0000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'aaa00000-0000-0000-0000-000000000001', 'Presupuesto Ortodoncia', 10000,
   'fade0000-0000-0000-0000-000000000001');

-- =============================================================================
-- Presupuesto items (1 for presupuesto_a1)
-- =============================================================================
INSERT INTO public.presupuesto_items (id, presupuesto_id, descripcion, costo_unitario, cantidad) VALUES
  ('dace0000-0000-0000-0000-000000000011', 'dace0000-0000-0000-0000-000000000001',
   'Tratamiento ortodoncico completo', 10000, 1);

-- =============================================================================
-- Antecedentes medicos (for org_a patient)
-- =============================================================================
INSERT INTO public.antecedentes_medicos (
  id, paciente_id, tipo_sangre, alergia_medicamento, alergia_cual
) VALUES
  ('abed0000-0000-0000-0000-000000000001', 'aaa00000-0000-0000-0000-000000000001',
   'O+', true, 'Penicilina');

-- =============================================================================
-- Test helper: RPC to check RLS status (used by schema integration tests)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.check_rls_status()
RETURNS TABLE(table_name text, rls_enabled boolean)
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT tablename::text, rowsecurity::boolean
  FROM pg_tables
  WHERE schemaname = 'public'
  ORDER BY tablename;
$$;

GRANT EXECUTE ON FUNCTION public.check_rls_status() TO anon, authenticated, service_role;
