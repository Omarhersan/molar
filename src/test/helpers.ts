import { vi } from 'vitest'
import { NextRequest } from 'next/server'

// ---------------------------------------------------------------------------
// Request helpers
// ---------------------------------------------------------------------------

/**
 * Creates a NextRequest for testing route handlers.
 * Route handlers use `request.nextUrl` which only exists on NextRequest.
 */
export function createRequest(path: string, init: RequestInit = {}): NextRequest {
  return new NextRequest(new URL(`http://localhost:3000${path}`), init)
}

/**
 * Creates a NextRequest with a JSON body (for POST/PUT/PATCH).
 */
export function createJsonRequest(
  path: string,
  body: Record<string, unknown>,
  method = 'POST',
): NextRequest {
  return createRequest(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

// ---------------------------------------------------------------------------
// Next.js 15 async params helper
// ---------------------------------------------------------------------------

/**
 * Wraps an object in the Next.js 15 async params format.
 * Usage: mockParams({ id: '123' })
 */
export function mockParams<T extends Record<string, string>>(obj: T) {
  return { params: Promise.resolve(obj) }
}

// ---------------------------------------------------------------------------
// Session mock
// ---------------------------------------------------------------------------

type Role = 'owner' | 'admin' | 'doctor' | 'recepcion' | 'contador'

interface MockSessionOverrides {
  userId?: string
  email?: string
  role?: Role
  organizationId?: string
  nipConfigured?: boolean
}

/**
 * Returns a mock session matching Molar's UserSession shape.
 * Pass overrides to change specific fields.
 */
export function mockSession(overrides: MockSessionOverrides = {}) {
  return {
    user: {
      id: overrides.userId ?? 'user-123',
      email: overrides.email ?? 'test@clinic.com',
    },
    role: overrides.role ?? ('admin' as Role),
    organizationId: overrides.organizationId ?? 'org-456',
    nipConfigured: overrides.nipConfigured ?? true,
  }
}

// ---------------------------------------------------------------------------
// Supabase mock builders
// ---------------------------------------------------------------------------

interface QueryResult {
  data: unknown
  error: { message: string; code?: string } | null
  count?: number | null
}

/**
 * Creates a thenable query chain that resolves to the given result.
 * This is what `.from()`, `.rpc()`, etc. return — NOT the top-level client.
 */
function createQueryChain(result: QueryResult) {
  const chain: Record<string, unknown> = {}
  const methods = [
    'select', 'insert', 'update', 'delete', 'upsert',
    'eq', 'neq', 'gt', 'gte', 'lt', 'lte',
    'is', 'in', 'ilike', 'like', 'or', 'not',
    'order', 'range', 'limit', 'single', 'maybeSingle',
    'returns',
  ]

  for (const method of methods) {
    chain[method] = vi.fn(() => chain)
  }

  // Only the query chain is thenable (so `await supabase.from(...).select(...)` works)
  Object.defineProperty(chain, 'then', {
    value: (resolve: (value: QueryResult) => void) =>
      Promise.resolve(result).then(resolve),
    writable: true,
    configurable: true,
  })

  return chain
}

/**
 * Creates a Supabase client mock that resolves to a single result.
 * The top-level object is NOT thenable — safe for `await createClient()`.
 * The inner chains (.from().select()...) ARE thenable — safe for `await supabase.from(...)`.
 */
export function createMockSupabase(overrides: Partial<QueryResult> = {}) {
  const result: QueryResult = {
    data: overrides.data ?? null,
    error: overrides.error ?? null,
    count: overrides.count ?? null,
  }

  const chain = createQueryChain(result)

  // Top-level mock: NOT thenable. Only has .from() and .rpc() as entry points.
  const mock: Record<string, unknown> = {
    from: vi.fn(() => chain),
    rpc: vi.fn(() => chain),
  }

  return { mock, chain }
}

/**
 * Creates a Supabase mock that returns different results for sequential queries.
 * Use for routes that call `.from()` multiple times with different tables.
 *
 * Usage:
 *   const mock = createMockSupabaseSequence([
 *     { data: patients, error: null },   // first .from() call
 *     { data: treatments, error: null },  // second .from() call
 *   ])
 */
/**
 * Creates a Supabase client mock that returns different results per sequential query.
 * Use for routes calling `.from()` multiple times with different tables.
 * Top-level is NOT thenable. Inner chains ARE thenable.
 */
export function createMockSupabaseSequence(results: Partial<QueryResult>[]) {
  let callIndex = 0

  const getNextChain = () => {
    const idx = callIndex++
    const r = results[idx] ?? results[results.length - 1]
    return createQueryChain({
      data: r.data ?? null,
      error: r.error ?? null,
      count: r.count ?? null,
    })
  }

  const mock: Record<string, unknown> = {
    from: vi.fn(() => getNextChain()),
    rpc: vi.fn(() => getNextChain()),
  }

  return mock
}

/**
 * Creates a Supabase mock with auth methods.
 * Use for routes that call supabase.auth.* (login, logout, signup, users).
 */
/**
 * Creates a Supabase client mock with auth methods.
 * Use for routes calling supabase.auth.* (login, logout, signup, users).
 * Top-level is NOT thenable. Has both .auth.* and .from() chain support.
 */
export function createMockSupabaseWithAuth(authOverrides: Record<string, unknown> = {}) {
  const { mock, chain } = createMockSupabase()

  const authMock = {
    signInWithPassword: vi.fn(async () => ({
      data: authOverrides.signInData ?? { user: { id: 'auth-user-1' }, session: { access_token: 'token' } },
      error: authOverrides.signInError ?? null,
    })),
    signOut: vi.fn(async () => ({
      error: authOverrides.signOutError ?? null,
    })),
    signUp: vi.fn(async () => ({
      data: authOverrides.signUpData ?? { user: { id: 'new-user-1' } },
      error: authOverrides.signUpError ?? null,
    })),
    getUser: vi.fn(async () => ({
      data: authOverrides.getUserData ?? { user: { id: 'auth-user-1', email: 'test@clinic.com' } },
      error: authOverrides.getUserError ?? null,
    })),
    admin: {
      createUser: vi.fn(async () => ({
        data: authOverrides.createUserData ?? { user: { id: 'created-user-1' } },
        error: authOverrides.createUserError ?? null,
      })),
      updateUserById: vi.fn(async () => ({
        data: authOverrides.updateUserData ?? { user: { id: 'updated-user-1' } },
        error: authOverrides.updateUserError ?? null,
      })),
      listUsers: vi.fn(async () => ({
        data: authOverrides.listUsersData ?? { users: [] },
        error: authOverrides.listUsersError ?? null,
      })),
      deleteUser: vi.fn(async () => ({
        data: authOverrides.deleteUserData ?? {},
        error: authOverrides.deleteUserError ?? null,
      })),
    },
  }

  mock.auth = authMock

  return { mock, chain, auth: authMock }
}
