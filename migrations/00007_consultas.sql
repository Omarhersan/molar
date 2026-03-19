CREATE TABLE public.consultas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  doctor_id UUID NOT NULL REFERENCES public.usuarios(id),
  tratamiento_id UUID REFERENCES public.tratamientos(id),
  fecha DATE NOT NULL,
  hora_inicio TIME NOT NULL,
  hora_fin TIME NOT NULL,
  estado public.estado_consulta DEFAULT 'programada',
  notas TEXT,
  motivo_cancelacion TEXT,
  creado_por_usuario_id UUID REFERENCES public.usuarios(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  catalogo_tratamiento_id UUID REFERENCES public.catalogo_tratamientos(id)
);

CREATE INDEX idx_consultas_organization_id ON public.consultas(organization_id);
CREATE INDEX idx_consultas_org_fecha ON public.consultas(organization_id, fecha);
CREATE INDEX idx_consultas_doctor_id ON public.consultas(doctor_id);
CREATE INDEX idx_consultas_paciente_id ON public.consultas(paciente_id);
CREATE INDEX idx_consultas_deleted_at ON public.consultas(deleted_at);
