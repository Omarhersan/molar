CREATE TABLE public.solicitudes_factura (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pago_id UUID REFERENCES public.pagos(id),
  rfc TEXT NOT NULL,
  razon_social TEXT NOT NULL,
  regimen_fiscal TEXT NOT NULL,
  uso_cfdi TEXT NOT NULL,
  cp TEXT NOT NULL,
  domicilio_fiscal TEXT NOT NULL,
  correo TEXT NOT NULL,
  status TEXT DEFAULT 'pendiente',
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now())
);
