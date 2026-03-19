-- Legacy table
CREATE TABLE public.tratamiento_cargos (
  id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  tratamiento_id UUID NOT NULL REFERENCES public.tratamientos(id),
  concepto TEXT NOT NULL,
  monto NUMERIC NOT NULL,
  fecha_cargo TIMESTAMPTZ DEFAULT now(),
  created_by UUID
);
