-- Expediente único por organización
ALTER TABLE public.pacientes
  ADD CONSTRAINT uq_pacientes_org_expediente UNIQUE (organization_id, expediente);

-- Email único por organización
ALTER TABLE public.usuarios
  ADD CONSTRAINT uq_usuarios_org_email UNIQUE (organization_id, email);

-- Código de catálogo único por organización
ALTER TABLE public.catalogo_tratamientos
  ADD CONSTRAINT uq_catalogo_org_codigo UNIQUE (organization_id, codigo);

-- Slug de organización ya es UNIQUE (definido en 00002)

-- Un reporte diario por fecha por organización
ALTER TABLE public.reportes_diarios
  ADD CONSTRAINT uq_reportes_org_fecha UNIQUE (organization_id, fecha);
