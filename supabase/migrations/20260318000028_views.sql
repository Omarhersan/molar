CREATE OR REPLACE VIEW public.v_saldo_paciente AS
SELECT
  p.id AS paciente_id,
  p.organization_id,
  COALESCE(SUM(c.monto_total), 0) AS total_cargos,
  COALESCE(SUM(pg.total_pagado), 0) AS total_pagos,
  COALESCE(SUM(c.monto_total), 0) - COALESCE(SUM(pg.total_pagado), 0) AS saldo_pendiente
FROM public.pacientes p
LEFT JOIN public.cargos c ON c.paciente_id = p.id
LEFT JOIN (
  SELECT paciente_id, SUM(monto) AS total_pagado
  FROM public.pagos
  WHERE deleted_at IS NULL AND estado = 'completado'
  GROUP BY paciente_id
) pg ON pg.paciente_id = p.id
GROUP BY p.id, p.organization_id;
