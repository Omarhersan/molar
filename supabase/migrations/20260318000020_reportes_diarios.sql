CREATE TABLE public.reportes_diarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  fecha DATE NOT NULL,
  total_efectivo NUMERIC DEFAULT 0.0,
  total_tarjeta_debito NUMERIC DEFAULT 0.0,
  total_tarjeta_credito NUMERIC DEFAULT 0.0,
  total_transferencia NUMERIC DEFAULT 0.0,
  total_cheque NUMERIC DEFAULT 0.0,
  total_otro NUMERIC DEFAULT 0.0,
  total_general NUMERIC,
  num_pagos INTEGER DEFAULT 0,
  num_facturas INTEGER DEFAULT 0,
  generado_por_usuario_id UUID REFERENCES public.usuarios(id),
  enviado_contador BOOLEAN DEFAULT false,
  fecha_envio TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_reportes_diarios_organization_id ON public.reportes_diarios(organization_id);
