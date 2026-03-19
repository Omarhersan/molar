CREATE TABLE public.api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  name VARCHAR NOT NULL,
  key_hash VARCHAR NOT NULL,
  key_prefix VARCHAR(8) NOT NULL,
  scopes TEXT[] DEFAULT '{}',
  last_used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES public.usuarios(id),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_api_keys_organization_id ON public.api_keys(organization_id);
CREATE UNIQUE INDEX idx_api_keys_key_prefix ON public.api_keys(key_prefix);
