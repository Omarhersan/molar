CREATE TABLE public.tratamientos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  codigo VARCHAR NOT NULL,
  nombre VARCHAR NOT NULL,
  descripcion TEXT,
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  doctor_asignado_id UUID REFERENCES public.usuarios(id),
  estado public.estado_tratamiento DEFAULT 'pendiente',
  costo_total NUMERIC,
  pagado NUMERIC DEFAULT 0.0,
  saldo_pendiente NUMERIC,
  fecha_inicio DATE,
  fecha_estimada_fin DATE,
  fecha_fin_real DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  familiar_responsable TEXT,
  institucion TEXT,
  diagnostico TEXT,
  plan_tratamiento TEXT,
  presupuesto_notas TEXT,
  doctor_id UUID REFERENCES public.usuarios(id)
);

CREATE INDEX idx_tratamientos_organization_id ON public.tratamientos(organization_id);
CREATE INDEX idx_tratamientos_paciente_id ON public.tratamientos(paciente_id);
