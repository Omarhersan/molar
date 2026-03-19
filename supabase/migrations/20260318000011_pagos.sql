CREATE TABLE public.pagos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  tratamiento_id UUID REFERENCES public.tratamientos(id),
  monto NUMERIC NOT NULL,
  metodo_pago public.metodo_pago NOT NULL,
  estado public.estado_pago DEFAULT 'completado',
  fecha_pago TIMESTAMPTZ DEFAULT now(),
  fecha_programada DATE,
  requiere_factura BOOLEAN DEFAULT false,
  factura_generada BOOLEAN DEFAULT false,
  numero_factura VARCHAR,
  fecha_factura DATE,
  ticket_impreso BOOLEAN DEFAULT false,
  numero_ticket VARCHAR,
  concepto TEXT,
  notas TEXT,
  registrado_por_usuario_id UUID NOT NULL REFERENCES public.usuarios(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  fecha DATE DEFAULT now()
);

CREATE INDEX idx_pagos_organization_id ON public.pagos(organization_id);
CREATE INDEX idx_pagos_org_fecha ON public.pagos(organization_id, fecha);
CREATE INDEX idx_pagos_paciente_id ON public.pagos(paciente_id);
CREATE INDEX idx_pagos_deleted_at ON public.pagos(deleted_at);
