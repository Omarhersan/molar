-- Fix Bug #3: evoluciones table missing paciente_id column
-- Code filters by .eq("paciente_id", pacienteId) which requires this column

ALTER TABLE public.evoluciones ADD COLUMN paciente_id UUID REFERENCES public.pacientes(id);

-- Backfill from tratamientos (each tratamiento has a paciente_id)
UPDATE public.evoluciones e SET paciente_id = t.paciente_id
FROM public.tratamientos t WHERE e.tratamiento_id = t.id;

-- Add index for the common query pattern
CREATE INDEX idx_evoluciones_paciente_id ON public.evoluciones(paciente_id);
