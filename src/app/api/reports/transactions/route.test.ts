import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSession } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  createRequest,
  mockSession,
  createMockSupabaseSequence,
} from '@/test/helpers'
import { GET } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

describe('GET /api/reports/transactions', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/reports/transactions?from=2024-01-01&to=2024-01-31')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns 400 when date range missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createRequest('/api/reports/transactions')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Rango de fechas requerido')
  })

  it('returns merged timeline with running balance', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const cargos = [
      { id: 'ch1', paciente_id: 'p1', concepto: 'Consulta', monto: 1000, created_at: '2024-01-10T10:00:00Z' },
      { id: 'ch2', paciente_id: 'p1', concepto: 'Radiografia', monto: 500, created_at: '2024-01-12T10:00:00Z' },
    ]

    const pagos = [
      { id: 'py1', paciente_id: 'p1', monto: 800, metodo_pago: 'efectivo', concepto: 'Abono', created_at: '2024-01-11T10:00:00Z' },
    ]

    const patients = [
      { id: 'p1', nombre: 'Ana', apellidos: 'Lopez' },
    ]

    // Prior charges for p1: 2000
    const priorCargos = [
      { paciente_id: 'p1', monto: 2000 },
    ]
    // Prior payments for p1: 1500
    const priorPagos = [
      { paciente_id: 'p1', monto: 1500 },
    ]

    // Call 1: cargos in range
    // Call 2: pagos in range
    // Call 3: pacientes (names)
    // Call 4: prior cargos
    // Call 5: prior pagos
    const mock = createMockSupabaseSequence([
      { data: cargos },
      { data: pagos },
      { data: patients },
      { data: priorCargos },
      { data: priorPagos },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/reports/transactions?from=2024-01-01&to=2024-01-31')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.total).toBe(3)
    expect(body.data).toHaveLength(3)

    // Prior balance for p1: 2000 - 1500 = 500

    // Row 1: cargo 1000 on Jan 10 (saldo_anterior=500, cargo=1000, debe=1500)
    expect(body.data[0]).toEqual(
      expect.objectContaining({
        paciente_id: 'p1',
        paciente_nombre: 'Ana Lopez',
        concepto: 'Consulta',
        saldo_anterior: 500,
        cargo: 1000,
        abono: 0,
        debe: 1500,
      }),
    )

    // Row 2: pago 800 on Jan 11 (saldo_anterior=1500, abono=800, debe=700)
    expect(body.data[1]).toEqual(
      expect.objectContaining({
        paciente_id: 'p1',
        concepto: 'Abono',
        saldo_anterior: 1500,
        cargo: 0,
        abono: 800,
        debe: 700,
      }),
    )

    // Row 3: cargo 500 on Jan 12 (saldo_anterior=700, cargo=500, debe=1200)
    expect(body.data[2]).toEqual(
      expect.objectContaining({
        paciente_id: 'p1',
        concepto: 'Radiografia',
        saldo_anterior: 700,
        cargo: 500,
        abono: 0,
        debe: 1200,
      }),
    )

    expect(mock.from).toHaveBeenNthCalledWith(1, 'cargos')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'pagos')
    expect(mock.from).toHaveBeenNthCalledWith(3, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(4, 'cargos')
    expect(mock.from).toHaveBeenNthCalledWith(5, 'pagos')
  })

  it('export=true returns all rows without pagination', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Generate 30 cargos for one patient
    const cargos = Array.from({ length: 30 }, (_, i) => ({
      id: `ch${i}`,
      paciente_id: 'p1',
      concepto: `Cargo ${i}`,
      monto: 100,
      created_at: `2024-01-${String(i + 1).padStart(2, '0')}T10:00:00Z`,
    }))

    // Call 1: cargos
    // Call 2: pagos (empty)
    // Call 3: pacientes
    // Call 4: prior cargos (empty)
    // Call 5: prior pagos (empty)
    const mock = createMockSupabaseSequence([
      { data: cargos },
      { data: [] },
      { data: [{ id: 'p1', nombre: 'Luis', apellidos: 'Ruiz' }] },
      { data: [] },
      { data: [] },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    // export=true, page=1, limit=25 (should be ignored with export)
    const req = createRequest('/api/reports/transactions?from=2024-01-01&to=2024-01-31&export=true&page=1&limit=25')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.total).toBe(30)
    // All 30 rows returned, not paginated to 25
    expect(body.data).toHaveLength(30)
    // No pagination metadata when exporting
    expect(body.page).toBeUndefined()
    expect(body.totalPages).toBeUndefined()
  })
})
