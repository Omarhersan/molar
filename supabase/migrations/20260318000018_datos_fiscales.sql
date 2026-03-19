CREATE TABLE public.datos_fiscales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id UUID REFERENCES public.pacientes(id),
  rfc TEXT NOT NULL,
  razon_social TEXT NOT NULL,
  regimen_fiscal TEXT NOT NULL,
  uso_cfdi TEXT NOT NULL,
  cp TEXT NOT NULL,
  domicilio_fiscal TEXT NOT NULL,
  correo TEXT NOT NULL,
  etiqueta TEXT DEFAULT 'Principal',
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now())
);
