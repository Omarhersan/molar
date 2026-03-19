CREATE TABLE public.usuarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  nombre VARCHAR NOT NULL,
  apellidos VARCHAR NOT NULL,
  email VARCHAR NOT NULL,
  password_hash VARCHAR NOT NULL,
  rol public.rol_usuario NOT NULL,
  estado public.estado_usuario DEFAULT 'activo',
  comision NUMERIC,
  clave_acceso_hash VARCHAR,
  ultimo_acceso TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  genero public.sexo_tipo DEFAULT 'masculino',
  telefono TEXT,
  last_sign_in_at TIMESTAMPTZ,
  last_activity TIMESTAMPTZ DEFAULT now(),
  nip_hash TEXT,
  firma_registrada TEXT,
  nip_configurado_at TIMESTAMPTZ
);

CREATE INDEX idx_usuarios_organization_id ON public.usuarios(organization_id);

-- Deferred FK: organization owner
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_owner_id_fkey
  FOREIGN KEY (owner_id) REFERENCES public.usuarios(id);
