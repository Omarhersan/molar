import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSession } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  createRequest,
  createJsonRequest,
  mockSession,
  createMockSupabase,
} from '@/test/helpers'
import { GET, POST } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateAdminClient = vi.mocked(createAdminClient)

// ---------------------------------------------------------------------------
// GET /api/users
// ---------------------------------------------------------------------------
describe('GET /api/users', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/users')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns paginated users with search and role filters', async () => {
    const users = [
      { id: 'u1', nombre: 'Ana', apellidos: 'Lopez', rol: 'doctor' },
    ]
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: users, count: 1 })
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createRequest('/api/users?page=2&limit=10&search=Ana&role=doctor')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.users).toEqual(users)
    expect(body.total).toBe(1)
    expect(body.page).toBe(2)
    expect(body.totalPages).toBe(1)
    expect(mock.from).toHaveBeenCalledWith('usuarios')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
    expect(chain.or).toHaveBeenCalled()
    expect(chain.eq).toHaveBeenCalledWith('rol', 'doctor')
    expect(chain.range).toHaveBeenCalledWith(10, 19)
    expect(chain.order).toHaveBeenCalledWith('created_at', { ascending: false })
  })
})

// ---------------------------------------------------------------------------
// POST /api/users
// ---------------------------------------------------------------------------
describe('POST /api/users', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 for missing required fields', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/users', { email: 'a@b.com' })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Campos requeridos faltantes')
  })

  it('creates auth user + upserts usuarios with org_id, returns 201', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const createdUser = { id: 'new-auth-1' }
    const fromChain: Record<string, unknown> = {}
    const chainMethods = [
      'select', 'insert', 'update', 'delete', 'upsert',
      'eq', 'neq', 'gt', 'gte', 'lt', 'lte',
      'is', 'in', 'ilike', 'like', 'or', 'not',
      'order', 'range', 'limit', 'single', 'maybeSingle', 'returns',
    ]
    for (const m of chainMethods) {
      fromChain[m] = vi.fn(() => fromChain)
    }
    Object.defineProperty(fromChain, 'then', {
      value: (resolve: (v: unknown) => void) =>
        Promise.resolve({ data: null, error: null }).then(resolve),
      writable: true,
      configurable: true,
    })

    const adminMock = {
      auth: {
        admin: {
          createUser: vi.fn(async () => ({
            data: { user: createdUser },
            error: null,
          })),
          listUsers: vi.fn(),
          updateUserById: vi.fn(),
        },
      },
      from: vi.fn(() => fromChain),
    }

    mockedCreateAdminClient.mockReturnValue(adminMock as never)

    const req = createJsonRequest('/api/users', {
      email: 'new@clinic.com',
      password: 'secret123',
      nombre: 'Carlos',
      apellidos: 'Ruiz',
      rol: 'doctor',
      telefono: '9511234567',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body.success).toBe(true)
    expect(body.user).toEqual(createdUser)

    expect(adminMock.auth.admin.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'new@clinic.com',
        password: 'secret123',
        email_confirm: true,
        user_metadata: { nombre: 'Carlos', apellidos: 'Ruiz', rol: 'doctor' },
      }),
    )
    expect(adminMock.from).toHaveBeenCalledWith('usuarios')
    expect(fromChain.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'new-auth-1',
        email: 'new@clinic.com',
        nombre: 'Carlos',
        apellidos: 'Ruiz',
        rol: 'doctor',
        telefono: '9511234567',
        estado: 'activo',
        organization_id: 'org-456',
        password_hash: 'MANAGED_BY_SUPABASE_AUTH',
      }),
    )
  })

  it('orphan recovery: when email already registered, updates existing user', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const existingUser = { id: 'existing-auth-1', email: 'orphan@clinic.com' }
    const updatedUser = { id: 'existing-auth-1' }

    const fromChain: Record<string, unknown> = {}
    const chainMethods = [
      'select', 'insert', 'update', 'delete', 'upsert',
      'eq', 'neq', 'gt', 'gte', 'lt', 'lte',
      'is', 'in', 'ilike', 'like', 'or', 'not',
      'order', 'range', 'limit', 'single', 'maybeSingle', 'returns',
    ]
    for (const m of chainMethods) {
      fromChain[m] = vi.fn(() => fromChain)
    }
    Object.defineProperty(fromChain, 'then', {
      value: (resolve: (v: unknown) => void) =>
        Promise.resolve({ data: null, error: null }).then(resolve),
      writable: true,
      configurable: true,
    })

    const adminMock = {
      auth: {
        admin: {
          createUser: vi.fn(async () => ({
            data: null,
            error: { message: 'A user with this email address has already been registered' },
          })),
          listUsers: vi.fn(async () => ({
            data: { users: [existingUser] },
            error: null,
          })),
          updateUserById: vi.fn(async () => ({
            data: { user: updatedUser },
            error: null,
          })),
        },
      },
      from: vi.fn(() => fromChain),
    }

    mockedCreateAdminClient.mockReturnValue(adminMock as never)

    const req = createJsonRequest('/api/users', {
      email: 'orphan@clinic.com',
      password: 'newpass',
      nombre: 'Orphan',
      apellidos: 'User',
      rol: 'recepcion',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body.success).toBe(true)
    expect(body.user).toEqual(updatedUser)

    // Verify orphan recovery flow
    expect(adminMock.auth.admin.createUser).toHaveBeenCalled()
    expect(adminMock.auth.admin.listUsers).toHaveBeenCalled()
    expect(adminMock.auth.admin.updateUserById).toHaveBeenCalledWith(
      'existing-auth-1',
      expect.objectContaining({
        password: 'newpass',
        email_confirm: true,
        user_metadata: { nombre: 'Orphan', apellidos: 'User', rol: 'recepcion' },
      }),
    )
    // Upsert with recovered user id
    expect(fromChain.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'existing-auth-1',
        organization_id: 'org-456',
      }),
    )
  })
})
