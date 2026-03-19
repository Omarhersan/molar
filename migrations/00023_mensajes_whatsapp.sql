CREATE TABLE public.mensajes_whatsapp (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id UUID REFERENCES public.pacientes(id),
  tipo TEXT NOT NULL,
  telefono TEXT NOT NULL,
  template_name TEXT NOT NULL,
  whatsapp_message_id TEXT,
  status TEXT DEFAULT 'sent',
  error TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
