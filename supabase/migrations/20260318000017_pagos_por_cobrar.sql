CREATE TABLE public.pagos_por_cobrar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id UUID NOT NULL REFERENCES public.pacientes(id),
  tratamiento_id UUID NOT NULL REFERENCES public.tratamientos(id),
  monto_esperado NUMERIC NOT NULL,
  monto_pagado NUMERIC DEFAULT 0.0,
  saldo_pendiente NUMERIC,
  fecha_vencimiento DATE,
  notas TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
