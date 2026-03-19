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

describe('GET /api/reports/charts', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/reports/charts?from=2024-01-01&to=2024-01-31')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns 400 when date range missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createRequest('/api/reports/charts')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Rango de fechas requerido')
  })

  it('returns chart data with correct groupings', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const citas = [
      { id: 'c1', doctor_id: 'd1', fecha: '2024-01-15', estado: 'completada' },
      { id: 'c2', doctor_id: 'd1', fecha: '2024-01-15', estado: 'programada' },
      { id: 'c3', doctor_id: 'd2', fecha: '2024-01-16', estado: 'completada' },
    ]

    const doctors = [
      { id: 'd1', nombre: 'Juan', apellidos: 'Perez Garcia' },
      { id: 'd2', nombre: 'Maria', apellidos: 'Lopez' },
    ]

    const pagos = [
      { monto: 1500, metodo_pago: 'efectivo' },
      { monto: 3000, metodo_pago: 'tarjeta' },
      { monto: 500, metodo_pago: 'efectivo' },
    ]

    // Call 1: consultas
    // Call 2: usuarios (doctor names)
    // Call 3: pagos
    const mock = createMockSupabaseSequence([
      { data: citas },
      { data: doctors },
      { data: pagos },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/reports/charts?from=2024-01-01&to=2024-01-31')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)

    // appointmentsByDoctor: d1 has 2, d2 has 1 (sorted desc)
    expect(body.appointmentsByDoctor).toEqual([
      { doctor: 'Dr. Juan Perez', count: 2 },
      { doctor: 'Dr. Maria Lopez', count: 1 },
    ])

    // revenueByMethod: efectivo=2000, tarjeta=3000 (sorted desc by total)
    expect(body.revenueByMethod).toEqual([
      { method: 'tarjeta', total: 3000 },
      { method: 'efectivo', total: 2000 },
    ])

    // appointmentsByDay: sorted by date asc
    expect(body.appointmentsByDay).toEqual([
      { date: '2024-01-15', count: 2 },
      { date: '2024-01-16', count: 1 },
    ])

    expect(mock.from).toHaveBeenNthCalledWith(1, 'consultas')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'usuarios')
    expect(mock.from).toHaveBeenNthCalledWith(3, 'pagos')
  })
})
