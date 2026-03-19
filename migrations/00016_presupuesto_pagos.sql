CREATE TABLE public.presupuesto_pagos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  presupuesto_id UUID REFERENCES public.presupuestos(id),
  descripcion VARCHAR,
  fecha_vencimiento DATE NOT NULL,
  monto NUMERIC NOT NULL,
  estado VARCHAR DEFAULT 'pendiente',
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
  fecha_pago DATE
);
