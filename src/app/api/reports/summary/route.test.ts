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

describe('GET /api/reports/summary', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/reports/summary?from=2024-01-01&to=2024-01-31')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns 400 when date range missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createRequest('/api/reports/summary')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Rango de fechas requerido')
  })

  it('returns summary stats with correct calculations', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const citas = [
      { id: 'c1', estado: 'completada' },
      { id: 'c2', estado: 'completada' },
      { id: 'c3', estado: 'cancelada' },
      { id: 'c4', estado: 'programada' },
      { id: 'c5', estado: 'en_consulta' },
    ]

    const pagos = [
      { monto: 1000, metodo_pago: 'efectivo' },
      { monto: 2500, metodo_pago: 'tarjeta' },
      { monto: 500, metodo_pago: 'efectivo' },
    ]

    // Call 1: consultas
    // Call 2: pacientes
    // Call 3: pagos
    const mock = createMockSupabaseSequence([
      { data: citas, count: 5 },
      { data: null, count: 8 },
      { data: pagos },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/reports/summary?from=2024-01-01&to=2024-01-31')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.totalCitas).toBe(5)
    // completada + en_consulta = 2 + 1 = 3
    expect(body.completadas).toBe(3)
    expect(body.cancelaciones).toBe(1)
    expect(body.nuevosPacientes).toBe(8)
    // ingresos = 1000 + 2500 + 500 = 4000
    expect(body.ingresos).toBe(4000)
    // ingresoPorCita = 4000 / 3 completadas
    expect(body.ingresoPorCita).toBeCloseTo(4000 / 3, 5)

    expect(mock.from).toHaveBeenNthCalledWith(1, 'consultas')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(3, 'pagos')
  })
})
