CREATE TABLE public.invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  email VARCHAR NOT NULL,
  rol public.rol_usuario NOT NULL DEFAULT 'recepcion',
  token VARCHAR UNIQUE NOT NULL,
  invited_by UUID NOT NULL REFERENCES public.usuarios(id),
  accepted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_invitations_token ON public.invitations(token);
CREATE INDEX idx_invitations_organization_id ON public.invitations(organization_id);
