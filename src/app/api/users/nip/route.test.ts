import { describe, it, expect, vi, beforeEach } from 'vitest'
import crypto from 'node:crypto'
import { getSession } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  createJsonRequest,
  mockSession,
  createMockSupabase,
  createMockSupabaseSequence,
} from '@/test/helpers'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateAdminClient = vi.mocked(createAdminClient)

// Helper: produce a real NIP hash using the same PBKDF2 params as the route
function makeNipHash(nip: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto
    .pbkdf2Sync(nip, salt, 100_000, 64, 'sha512')
    .toString('hex')
  return `${salt}:${derived}`
}

// Because the route uses a module-scoped Map for rate limiting, we need
// fresh module state per test to avoid cross-test contamination.
async function importRoute() {
  const mod = await import('./route')
  return mod
}

describe('POST /api/users/nip', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetModules()
  })

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createJsonRequest('/api/users/nip', { action: 'setup' })

    const { POST } = await importRoute()
    const res = await POST(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns 404 when usuario not found', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({ data: null })
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/users/nip', { action: 'setup' })

    const { POST } = await importRoute()
    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Usuario no encontrado')
  })

  it('setup: returns 403 for non-doctor roles', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({
      data: { id: 'user-123', rol: 'recepcion', nip_hash: null, firma_registrada: null, nip_configurado_at: null },
    })
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/users/nip', {
      action: 'setup',
      nip: '1234',
      nip_confirm: '1234',
      firma: 'data:image/png;base64,abc',
    })

    const { POST } = await importRoute()
    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(403)
    expect(body.error).toBe('Solo doctores pueden configurar NIP')
  })

  it('setup: returns 400 for non-4-digit NIP', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({
      data: { id: 'user-123', rol: 'doctor', nip_hash: null, firma_registrada: null, nip_configurado_at: null },
    })
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/users/nip', {
      action: 'setup',
      nip: '12',
      nip_confirm: '12',
      firma: 'data:image/png;base64,abc',
    })

    const { POST } = await importRoute()
    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('NIP debe ser 4 dígitos')
  })

  it('setup: returns 400 when NIP and confirmation do not match', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({
      data: { id: 'user-123', rol: 'doctor', nip_hash: null, firma_registrada: null, nip_configurado_at: null },
    })
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/users/nip', {
      action: 'setup',
      nip: '1234',
      nip_confirm: '5678',
      firma: 'data:image/png;base64,abc',
    })

    const { POST } = await importRoute()
    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('NIP y confirmación no coinciden')
  })

  it('setup: returns 400 when firma missing or not data:image format', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({
      data: { id: 'user-123', rol: 'doctor', nip_hash: null, firma_registrada: null, nip_configurado_at: null },
    })
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/users/nip', {
      action: 'setup',
      nip: '1234',
      nip_confirm: '1234',
      firma: 'not-a-data-image',
    })

    const { POST } = await importRoute()
    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Firma requerida')
  })

  it('setup: successfully hashes NIP and stores it', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: fetch usuario (doctor)
    // Call 2: update with hashed NIP
    const mock = createMockSupabaseSequence([
      { data: { id: 'user-123', rol: 'doctor', nip_hash: null, firma_registrada: null, nip_configurado_at: null } },
      { data: null },
    ])
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/users/nip', {
      action: 'setup',
      nip: '9876',
      nip_confirm: '9876',
      firma: 'data:image/png;base64,abc123',
    })

    const { POST } = await importRoute()
    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    // Verify .from('usuarios').update() was called with a proper hash
    expect(mock.from).toHaveBeenNthCalledWith(2, 'usuarios')
    const updateChain = (mock.from as ReturnType<typeof vi.fn>).mock.results[1].value
    expect(updateChain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        nip_hash: expect.stringMatching(/^[a-f0-9]{32}:[a-f0-9]+$/),
        firma_registrada: 'data:image/png;base64,abc123',
        nip_configurado_at: expect.any(String),
      }),
    )
  })

  it('verify: returns 400 when NIP not configured (no nip_hash)', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({
      data: { id: 'user-123', rol: 'doctor', nip_hash: null, firma_registrada: null, nip_configurado_at: null },
    })
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/users/nip', {
      action: 'verify',
      nip: '1234',
    })

    const { POST } = await importRoute()
    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('NIP no configurado')
  })

  it('verify: returns 401 with remaining attempts on incorrect NIP', async () => {
    const realHash = makeNipHash('1234')
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({
      data: {
        id: 'user-123',
        rol: 'doctor',
        nip_hash: realHash,
        firma_registrada: 'data:image/png;base64,sig',
        nip_configurado_at: '2024-01-01',
      },
    })
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/users/nip', {
      action: 'verify',
      nip: '0000', // wrong NIP
    })

    const { POST } = await importRoute()
    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(401)
    expect(body.success).toBe(false)
    expect(body.error).toBe('NIP incorrecto')
    expect(typeof body.remaining).toBe('number')
    expect(body.remaining).toBe(4) // 5 max - 1 failure
  })

  it('verify: returns success with firma on correct NIP', async () => {
    const correctNip = '5678'
    const realHash = makeNipHash(correctNip)
    const firmaValue = 'data:image/png;base64,signature123'

    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({
      data: {
        id: 'user-123',
        rol: 'doctor',
        nip_hash: realHash,
        firma_registrada: firmaValue,
        nip_configurado_at: '2024-01-01',
      },
    })
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/users/nip', {
      action: 'verify',
      nip: correctNip,
    })

    const { POST } = await importRoute()
    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.firma).toBe(firmaValue)
  })
})
