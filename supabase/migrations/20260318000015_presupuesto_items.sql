CREATE TABLE public.presupuesto_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  presupuesto_id UUID REFERENCES public.presupuestos(id),
  descripcion TEXT NOT NULL,
  costo_unitario NUMERIC DEFAULT 0,
  cantidad INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT timezone('utc', now())
);

-- Deferred FK from cargos
ALTER TABLE public.cargos
  ADD CONSTRAINT cargos_presupuesto_item_id_fkey
  FOREIGN KEY (presupuesto_item_id) REFERENCES public.presupuesto_items(id);
