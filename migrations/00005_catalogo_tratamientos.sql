CREATE TABLE public.catalogo_tratamientos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  codigo VARCHAR NOT NULL,
  nombre VARCHAR NOT NULL,
  duracion INTEGER DEFAULT 30,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
  precio NUMERIC DEFAULT 0,
  color TEXT
);

CREATE INDEX idx_catalogo_tratamientos_organization_id ON public.catalogo_tratamientos(organization_id);
