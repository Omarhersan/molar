CREATE TABLE public.pago_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pago_id UUID NOT NULL REFERENCES public.pagos(id),
  concepto VARCHAR NOT NULL,
  cantidad INTEGER DEFAULT 1,
  created_at TIMESTAMP DEFAULT now(),
  monto_unitario NUMERIC DEFAULT 0
);
