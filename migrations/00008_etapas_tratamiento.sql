CREATE TABLE public.etapas_tratamiento (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tratamiento_id UUID NOT NULL REFERENCES public.tratamientos(id),
  numero_etapa INTEGER NOT NULL,
  nombre TEXT NOT NULL,
  descripcion TEXT,
  estado public.etapa_estado DEFAULT 'pendiente',
  fecha_programada DATE,
  fecha_real DATE,
  notas TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  procedimiento_programado TEXT,
  procedimiento_realizado TEXT,
  hora_inicio TIME,
  doctor_id UUID REFERENCES public.usuarios(id)
);

CREATE INDEX idx_etapas_tratamiento_id ON public.etapas_tratamiento(tratamiento_id);
