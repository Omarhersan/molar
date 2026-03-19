import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createClient } from '@/lib/supabase/server'
import { createMockSupabaseSequence } from '@/test/helpers'
import { updatePresupuestoPagosStatus } from './paymentService'

const mockedCreateClient = vi.mocked(createClient)

describe('updatePresupuestoPagosStatus', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns early when no approved presupuestos found', async () => {
    const mock = createMockSupabaseSequence([
      { data: [] }, // presupuestos query returns empty
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    await updatePresupuestoPagosStatus('patient-1')

    expect(mock.from).toHaveBeenCalledTimes(1)
    expect(mock.from).toHaveBeenCalledWith('presupuestos')
  })

  it('marks cuotas as "pagado" when totalPaid covers the monto', async () => {
    const cuota1 = { id: 'c1', monto: 500, estado: 'pendiente', presupuesto_id: 'pres-1' }
    const cuota2 = { id: 'c2', monto: 500, estado: 'pendiente', presupuesto_id: 'pres-1' }

    const mock = createMockSupabaseSequence([
      { data: [{ id: 'pres-1', monto_total: 1000 }] },       // 1. presupuestos
      { data: [cuota1, cuota2] },                              // 2. presupuesto_pagos (cuotas)
      { data: [{ monto: 600 }, { monto: 500 }] },             // 3. pagos (totalPaid = 1100)
      { data: null },                                          // 4. update cuota1 -> pagado
      { data: null },                                          // 5. update cuota2 -> pagado
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    await updatePresupuestoPagosStatus('patient-1')

    // Both cuotas should be updated to "pagado"
    expect(mock.from).toHaveBeenCalledTimes(5)

    // Verify cuota1 update
    const chain4 = mock.from.mock.results[3].value
    expect(chain4.update).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'pagado' }),
    )
    expect(chain4.eq).toHaveBeenCalledWith('id', 'c1')

    // Verify cuota2 update
    const chain5 = mock.from.mock.results[4].value
    expect(chain5.update).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'pagado' }),
    )
    expect(chain5.eq).toHaveBeenCalledWith('id', 'c2')
  })

  it('reverts cuota to "pendiente" when totalPaid insufficient', async () => {
    const cuota1 = { id: 'c1', monto: 500, estado: 'pagado', presupuesto_id: 'pres-1' }

    const mock = createMockSupabaseSequence([
      { data: [{ id: 'pres-1', monto_total: 500 }] },  // 1. presupuestos
      { data: [cuota1] },                                // 2. cuotas
      { data: [] },                                      // 3. pagos (totalPaid = 0)
      { data: null },                                    // 4. update cuota1 -> pendiente
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    await updatePresupuestoPagosStatus('patient-1')

    expect(mock.from).toHaveBeenCalledTimes(4)

    const chain4 = mock.from.mock.results[3].value
    expect(chain4.update).toHaveBeenCalledWith({
      estado: 'pendiente',
      fecha_pago: null,
    })
    expect(chain4.eq).toHaveBeenCalledWith('id', 'c1')
  })

  it('handles multiple cuotas with partial payment (first paid, second not)', async () => {
    const cuota1 = { id: 'c1', monto: 300, estado: 'pendiente', presupuesto_id: 'pres-1' }
    const cuota2 = { id: 'c2', monto: 400, estado: 'pendiente', presupuesto_id: 'pres-1' }

    const mock = createMockSupabaseSequence([
      { data: [{ id: 'pres-1', monto_total: 700 }] },  // 1. presupuestos
      { data: [cuota1, cuota2] },                        // 2. cuotas
      { data: [{ monto: 300 }] },                        // 3. pagos (totalPaid = 300)
      { data: null },                                    // 4. update cuota1 -> pagado
      // cuota2: remaining (0) < monto (400), estado is "pendiente" already -> no update
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    await updatePresupuestoPagosStatus('patient-1')

    // cuota1 gets updated to pagado; cuota2 is already "pendiente" so no update call
    expect(mock.from).toHaveBeenCalledTimes(4)

    const chain4 = mock.from.mock.results[3].value
    expect(chain4.update).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'pagado' }),
    )
    expect(chain4.eq).toHaveBeenCalledWith('id', 'c1')
  })

  it('handles null pagos gracefully (totalPaid = 0)', async () => {
    const cuota1 = { id: 'c1', monto: 500, estado: 'pendiente', presupuesto_id: 'pres-1' }

    const mock = createMockSupabaseSequence([
      { data: [{ id: 'pres-1', monto_total: 500 }] },  // 1. presupuestos
      { data: [cuota1] },                                // 2. cuotas
      { data: null },                                    // 3. pagos returns null
      // cuota1: remaining (0) < monto (500), estado "pendiente" -> no update
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    await updatePresupuestoPagosStatus('patient-1')

    // No update calls because totalPaid=0 and cuota is already "pendiente"
    expect(mock.from).toHaveBeenCalledTimes(3)
  })
})
