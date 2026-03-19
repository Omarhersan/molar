CREATE TABLE public.media_pacientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  evolucion_id UUID REFERENCES public.evoluciones_tratamiento(id),
  subido_por UUID REFERENCES public.usuarios(id),
  tipo public.media_tipo NOT NULL,
  subtipo public.media_subtipo NOT NULL,
  storage_path TEXT NOT NULL,
  storage_bucket TEXT DEFAULT 'media-clinica',
  nombre_original TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  tamano_bytes BIGINT NOT NULL,
  descripcion TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  source_system TEXT,
  source_filename TEXT,
  source_radio_id TEXT,
  synced_at TIMESTAMPTZ
);

CREATE INDEX idx_media_pacientes_organization_id ON public.media_pacientes(organization_id);
