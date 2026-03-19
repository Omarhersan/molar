CREATE TABLE public.plan_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan public.plan_tipo UNIQUE NOT NULL,
  max_usuarios INTEGER,
  max_pacientes INTEGER,
  max_storage_mb INTEGER,
  max_consultas_mes INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

INSERT INTO public.plan_limits (plan, max_usuarios, max_pacientes, max_storage_mb, max_consultas_mes) VALUES
  ('free', 2, 50, 500, 100),
  ('pro', 10, NULL, 5000, NULL),
  ('enterprise', NULL, NULL, NULL, NULL);
