-- RPC to recalculate treatment balance in a single database call
CREATE OR REPLACE FUNCTION recalculate_treatment_balance(p_tratamiento_id UUID)
RETURNS JSON AS $$
DECLARE
  v_total_paid NUMERIC;
  v_costo_total NUMERIC;
  v_saldo_pendiente NUMERIC;
BEGIN
  SELECT COALESCE(SUM(monto), 0) INTO v_total_paid
  FROM pagos
  WHERE tratamiento_id = p_tratamiento_id;

  SELECT COALESCE(costo_total, 0) INTO v_costo_total
  FROM tratamientos
  WHERE id = p_tratamiento_id;

  v_saldo_pendiente := v_costo_total - v_total_paid;

  UPDATE tratamientos
  SET pagado = v_total_paid,
      saldo_pendiente = v_saldo_pendiente,
      updated_at = NOW()
  WHERE id = p_tratamiento_id;

  RETURN json_build_object(
    'total_paid', v_total_paid,
    'costo_total', v_costo_total,
    'saldo_pendiente', v_saldo_pendiente
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
