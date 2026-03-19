import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  createJsonRequest,
  createMockSupabaseSequence,
} from '@/test/helpers'
import { POST } from './route'

const mockedCreateAdminClient = vi.mocked(createAdminClient)

describe('POST /api/public/pacientes', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 when paciente_id missing', async () => {
    const req = createJsonRequest('/api/public/pacientes', {
      telefono_principal: '9511234567',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('paciente_id requerido')
  })

  it('only allows whitelisted fields and sets datos_confirmados: true', async () => {
    // Call 1: patient lookup
    // Call 2: update patient
    const mock = createMockSupabaseSequence([
      { data: { id: 'p1', organization_id: 'org-1' } },
      { data: null },
    ])
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/public/pacientes', {
      paciente_id: 'p1',
      telefono_principal: '9511234567',
      email: 'patient@mail.com',
      nombre: 'SHOULD_BE_IGNORED',
      apellidos: 'SHOULD_BE_IGNORED',
      organization_id: 'SHOULD_BE_IGNORED',
      sexo: 'M',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    // Verify the update call used only whitelisted fields + datos_confirmados
    const updateChain = (mock.from as ReturnType<typeof vi.fn>).mock.results[1].value
    expect(updateChain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        telefono_principal: '9511234567',
        email: 'patient@mail.com',
        sexo: 'M',
        datos_confirmados: true,
      }),
    )

    // Ensure non-whitelisted fields were NOT included
    const updateArg = updateChain.update.mock.calls[0][0]
    expect(updateArg).not.toHaveProperty('nombre')
    expect(updateArg).not.toHaveProperty('apellidos')
    expect(updateArg).not.toHaveProperty('organization_id')
  })

  it('upserts antecedentes when provided', async () => {
    // Call 1: patient lookup
    // Call 2: update patient
    // Call 3: upsert antecedentes
    const mock = createMockSupabaseSequence([
      { data: { id: 'p1', organization_id: 'org-1' } },
      { data: null },
      { data: null },
    ])
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/public/pacientes', {
      paciente_id: 'p1',
      telefono_principal: '9510000000',
      antecedentes: { alergias: 'Penicilina', diabetes: true },
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    expect(mock.from).toHaveBeenNthCalledWith(1, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(3, 'antecedentes_medicos')

    // Verify upsert called with antecedentes + paciente_id
    const upsertChain = (mock.from as ReturnType<typeof vi.fn>).mock.results[2].value
    expect(upsertChain.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        paciente_id: 'p1',
        alergias: 'Penicilina',
        diabetes: true,
      }),
      { onConflict: 'paciente_id' },
    )
  })
})
