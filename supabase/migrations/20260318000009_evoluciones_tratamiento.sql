CREATE TABLE public.evoluciones_tratamiento (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tratamiento_id UUID REFERENCES public.tratamientos(id),
  etapa_id UUID REFERENCES public.etapas_tratamiento(id),
  doctor_id UUID REFERENCES public.usuarios(id),
  fecha_visita DATE DEFAULT CURRENT_DATE,
  hora_inicio TIME,
  procedimiento_programado TEXT,
  procedimiento_realizado TEXT,
  observaciones TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  firma TEXT
);

CREATE INDEX idx_evoluciones_tratamiento_id ON public.evoluciones_tratamiento(tratamiento_id);
