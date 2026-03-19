CREATE TABLE public.registro_asistencias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  consulta_id UUID REFERENCES public.consultas(id),
  fecha DATE NOT NULL,
  estado public.estado_asistencia NOT NULL,
  notas TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
