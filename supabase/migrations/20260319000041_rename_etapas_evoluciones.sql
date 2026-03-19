-- Rename tables to match application code expectations
-- Fixes Bug #1 (etapas_tratamiento → etapas) and Bug #2 (evoluciones_tratamiento → evoluciones)

-- Step 1: Rename tables
ALTER TABLE public.etapas_tratamiento RENAME TO etapas;
ALTER TABLE public.evoluciones_tratamiento RENAME TO evoluciones;

-- Step 2: Add organization_id to both tables (code filters by it directly)
ALTER TABLE public.etapas ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
ALTER TABLE public.evoluciones ADD COLUMN organization_id UUID REFERENCES public.organizations(id);

-- Step 3: Backfill organization_id from tratamientos
UPDATE public.etapas e SET organization_id = t.organization_id
FROM public.tratamientos t WHERE e.tratamiento_id = t.id;

UPDATE public.evoluciones e SET organization_id = t.organization_id
FROM public.tratamientos t WHERE e.tratamiento_id = t.id;

-- Step 4: Rename columns in evoluciones to match code expectations
-- Code uses: .order("fecha", ...) and .order("hora", ...)
-- DB has: fecha_visita and hora_inicio
ALTER TABLE public.evoluciones RENAME COLUMN fecha_visita TO fecha;
ALTER TABLE public.evoluciones RENAME COLUMN hora_inicio TO hora;

-- Step 5: Rename FK constraints to match PostgREST hints used in code
-- Code uses: usuarios!evoluciones_doctor_id_fkey(...)
-- Actual constraint after rename is still: evoluciones_tratamiento_doctor_id_fkey
ALTER TABLE public.evoluciones RENAME CONSTRAINT evoluciones_tratamiento_doctor_id_fkey TO evoluciones_doctor_id_fkey;
ALTER TABLE public.evoluciones RENAME CONSTRAINT evoluciones_tratamiento_tratamiento_id_fkey TO evoluciones_tratamiento_id_fkey;
ALTER TABLE public.evoluciones RENAME CONSTRAINT evoluciones_tratamiento_etapa_id_fkey TO evoluciones_etapa_id_fkey;

-- Step 6: Drop old RLS policies (they traveled with the renamed tables)
-- and create new ones using direct organization_id check
DROP POLICY IF EXISTS tenant_isolation ON public.etapas;
CREATE POLICY tenant_isolation ON public.etapas FOR ALL
  USING (organization_id = public.current_user_org_id());

DROP POLICY IF EXISTS tenant_isolation ON public.evoluciones;
CREATE POLICY tenant_isolation ON public.evoluciones FOR ALL
  USING (organization_id = public.current_user_org_id());

-- Step 7: Add indexes for organization_id
CREATE INDEX idx_etapas_organization_id ON public.etapas(organization_id);
CREATE INDEX idx_evoluciones_organization_id ON public.evoluciones(organization_id);
