-- Enable RLS on all tenant tables
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pacientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalogo_tratamientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tratamientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.etapas_tratamiento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evoluciones_tratamiento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.antecedentes_medicos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pago_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cargos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presupuestos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presupuesto_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presupuesto_pagos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagos_por_cobrar ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.datos_fiscales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.solicitudes_factura ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reportes_diarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registro_asistencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_pacientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mensajes_whatsapp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_billing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_features ENABLE ROW LEVEL SECURITY;

-- Helper: get current user's organization_id from JWT
CREATE OR REPLACE FUNCTION public.current_user_org_id()
RETURNS UUID AS $$
  SELECT organization_id FROM public.usuarios WHERE id = auth.uid()
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ======================
-- Policies: tables with direct organization_id
-- ======================

-- organizations: user can only see their own org
CREATE POLICY org_isolation ON public.organizations
  FOR ALL USING (id = public.current_user_org_id());

-- Generic policy for tables with organization_id column
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'usuarios', 'pacientes', 'catalogo_tratamientos', 'tratamientos',
    'consultas', 'pagos', 'cargos', 'presupuestos', 'reportes_diarios',
    'media_pacientes', 'invitations', 'organization_billing', 'audit_log',
    'notifications', 'api_keys', 'organization_features'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON public.%I FOR ALL USING (organization_id = public.current_user_org_id())',
      t
    );
  END LOOP;
END $$;

-- ======================
-- Policies: child tables (inherit via parent FK)
-- ======================

-- etapas_tratamiento → tratamientos
CREATE POLICY tenant_isolation ON public.etapas_tratamiento
  FOR ALL USING (
    tratamiento_id IN (SELECT id FROM public.tratamientos WHERE organization_id = public.current_user_org_id())
  );

-- evoluciones_tratamiento → tratamientos
CREATE POLICY tenant_isolation ON public.evoluciones_tratamiento
  FOR ALL USING (
    tratamiento_id IN (SELECT id FROM public.tratamientos WHERE organization_id = public.current_user_org_id())
  );

-- antecedentes_medicos → pacientes
CREATE POLICY tenant_isolation ON public.antecedentes_medicos
  FOR ALL USING (
    paciente_id IN (SELECT id FROM public.pacientes WHERE organization_id = public.current_user_org_id())
  );

-- pago_items → pagos
CREATE POLICY tenant_isolation ON public.pago_items
  FOR ALL USING (
    pago_id IN (SELECT id FROM public.pagos WHERE organization_id = public.current_user_org_id())
  );

-- presupuesto_items → presupuestos
CREATE POLICY tenant_isolation ON public.presupuesto_items
  FOR ALL USING (
    presupuesto_id IN (SELECT id FROM public.presupuestos WHERE organization_id = public.current_user_org_id())
  );

-- presupuesto_pagos → presupuestos
CREATE POLICY tenant_isolation ON public.presupuesto_pagos
  FOR ALL USING (
    presupuesto_id IN (SELECT id FROM public.presupuestos WHERE organization_id = public.current_user_org_id())
  );

-- pagos_por_cobrar → pacientes
CREATE POLICY tenant_isolation ON public.pagos_por_cobrar
  FOR ALL USING (
    paciente_id IN (SELECT id FROM public.pacientes WHERE organization_id = public.current_user_org_id())
  );

-- datos_fiscales → pacientes
CREATE POLICY tenant_isolation ON public.datos_fiscales
  FOR ALL USING (
    paciente_id IN (SELECT id FROM public.pacientes WHERE organization_id = public.current_user_org_id())
  );

-- solicitudes_factura → pagos
CREATE POLICY tenant_isolation ON public.solicitudes_factura
  FOR ALL USING (
    pago_id IN (SELECT id FROM public.pagos WHERE organization_id = public.current_user_org_id())
  );

-- registro_asistencias → consultas
CREATE POLICY tenant_isolation ON public.registro_asistencias
  FOR ALL USING (
    consulta_id IN (SELECT id FROM public.consultas WHERE organization_id = public.current_user_org_id())
  );

-- mensajes_whatsapp → pacientes
CREATE POLICY tenant_isolation ON public.mensajes_whatsapp
  FOR ALL USING (
    paciente_id IN (SELECT id FROM public.pacientes WHERE organization_id = public.current_user_org_id())
  );
