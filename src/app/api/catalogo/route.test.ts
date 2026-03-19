import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSession } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  createJsonRequest,
  mockSession,
  createMockSupabase,
} from '@/test/helpers'
import { GET, POST, PUT, DELETE } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

describe('GET /api/catalogo', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)

    const res = await GET()
    const body = await res.json()

    expect(res.status).toBe(401)
    expect(body.error).toBe('No autenticado')
  })

  it('returns catalog items with org_id filter and 300s cache', async () => {
    const items = [{ id: '1', nombre: 'Limpieza', codigo: 'LMP' }]
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: items })
    mockedCreateClient.mockResolvedValue(mock as never)

    const res = await GET()
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body).toEqual(items)
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300')
    expect(mock.from).toHaveBeenCalledWith('catalogo_tratamientos')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
    expect(chain.eq).toHaveBeenCalledWith('active', true)
  })

  it('returns 500 on Supabase error', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({ error: { message: 'DB down' } })
    mockedCreateClient.mockResolvedValue(mock as never)

    const res = await GET()
    const body = await res.json()

    expect(res.status).toBe(500)
    expect(body.error).toBe('DB down')
  })
})

describe('POST /api/catalogo', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createJsonRequest('/api/catalogo', { nombre: 'X' })

    const res = await POST(req)

    expect(res.status).toBe(401)
  })

  it('returns 400 when nombre is missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/catalogo', { codigo: 'X' })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Nombre requerido')
  })

  it('inserts with org_id and returns 201', async () => {
    const inserted = [{ id: 'new-1', nombre: 'Brackets' }]
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: inserted })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/catalogo', {
      nombre: 'Brackets',
      precio: 5000,
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body).toEqual(inserted)
    expect(mock.from).toHaveBeenCalledWith('catalogo_tratamientos')
    expect(chain.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        nombre: 'Brackets',
        precio: 5000,
        organization_id: 'org-456',
        active: true,
      }),
    ])
  })
})

describe('PUT /api/catalogo', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createJsonRequest('/api/catalogo', { id: '1' }, 'PUT')

    const res = await PUT(req)

    expect(res.status).toBe(401)
  })

  it('returns 400 when id is missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/catalogo', { nombre: 'Updated' }, 'PUT')

    const res = await PUT(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('ID requerido')
  })

  it('updates with org_id filter', async () => {
    const updated = [{ id: '1', nombre: 'Updated' }]
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: updated })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/catalogo', { id: '1', nombre: 'Updated' }, 'PUT')

    const res = await PUT(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body).toEqual(updated)
    expect(chain.update).toHaveBeenCalledWith({ nombre: 'Updated' })
    expect(chain.eq).toHaveBeenCalledWith('id', '1')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})

describe('DELETE /api/catalogo', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 when id is missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/catalogo', {}, 'DELETE')

    const res = await DELETE(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('ID requerido')
  })

  it('soft-deletes (sets active: false) with org_id filter', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: null })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/catalogo', { id: 'cat-99' }, 'DELETE')

    const res = await DELETE(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(chain.update).toHaveBeenCalledWith({ active: false })
    expect(chain.eq).toHaveBeenCalledWith('id', 'cat-99')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})
