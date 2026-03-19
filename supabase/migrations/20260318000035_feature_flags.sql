CREATE TABLE public.feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR UNIQUE NOT NULL,
  description TEXT,
  enabled_by_default BOOLEAN DEFAULT false,
  min_plan public.plan_tipo DEFAULT 'enterprise',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.organization_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  feature_id UUID NOT NULL REFERENCES public.feature_flags(id),
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(organization_id, feature_id)
);

CREATE INDEX idx_org_features_organization_id ON public.organization_features(organization_id);
