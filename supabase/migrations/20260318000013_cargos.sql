CREATE TABLE public.cargos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  tratamiento_id UUID REFERENCES public.tratamientos(id),
  presupuesto_item_id UUID, -- FK added in 00015 after presupuesto_items exists
  concepto TEXT NOT NULL,
  cantidad INTEGER DEFAULT 1,
  monto_unitario NUMERIC DEFAULT 0,
  monto_total NUMERIC,
  fecha_cargo DATE DEFAULT CURRENT_DATE,
  notas TEXT,
  created_by UUID REFERENCES public.usuarios(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_cargos_organization_id ON public.cargos(organization_id);
CREATE INDEX idx_cargos_paciente_id ON public.cargos(paciente_id);
