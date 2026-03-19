CREATE TABLE public.sync_pending_review (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_system TEXT DEFAULT 'sidexis',
  filename TEXT NOT NULL,
  apellidos_parsed TEXT,
  inicial_parsed TEXT,
  radio_id TEXT,
  storage_path TEXT,
  suggested_paciente_id UUID REFERENCES public.pacientes(id),
  resolved_paciente_id UUID REFERENCES public.pacientes(id),
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES public.usuarios(id)
);
