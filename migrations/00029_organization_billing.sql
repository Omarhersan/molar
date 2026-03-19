CREATE TABLE public.organization_billing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  monto NUMERIC NOT NULL,
  concepto TEXT NOT NULL,
  metodo_pago TEXT,
  status TEXT DEFAULT 'completado',
  periodo_inicio DATE,
  periodo_fin DATE,
  stripe_payment_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_org_billing_organization_id ON public.organization_billing(organization_id);
CREATE INDEX idx_org_billing_created_at ON public.organization_billing(created_at);
