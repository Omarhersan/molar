CREATE TABLE public.sync_patient_map (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_system TEXT DEFAULT 'sidexis',
  source_apellidos TEXT NOT NULL,
  source_inicial TEXT,
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  match_type TEXT DEFAULT 'auto',
  created_at TIMESTAMPTZ DEFAULT now()
);
