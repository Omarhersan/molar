CREATE TABLE public.presupuestos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  titulo VARCHAR NOT NULL,
  monto_total NUMERIC DEFAULT 0,
  estado VARCHAR DEFAULT 'borrador',
  tratamiento_id UUID REFERENCES public.tratamientos(id),
  created_by UUID REFERENCES public.usuarios(id),
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ DEFAULT timezone('utc', now())
);

CREATE INDEX idx_presupuestos_organization_id ON public.presupuestos(organization_id);
