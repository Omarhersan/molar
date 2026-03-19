import { describe, it, expect } from 'vitest'
import {
  DEFAULT_REDIRECT,
  MENU_ITEMS,
  ROUTE_PERMISSIONS,
  API_ROUTE_PERMISSIONS,
  type Role,
} from './permissions'

const ALL_ROLES: Role[] = ['owner', 'admin', 'doctor', 'recepcion', 'contador']

describe('permissions config', () => {
  it('all roles have a DEFAULT_REDIRECT entry', () => {
    for (const role of ALL_ROLES) {
      expect(DEFAULT_REDIRECT[role]).toBeDefined()
      expect(typeof DEFAULT_REDIRECT[role]).toBe('string')
      expect(DEFAULT_REDIRECT[role].length).toBeGreaterThan(0)
    }
  })

  it('all MENU_ITEMS have valid requiredRole values', () => {
    for (const item of MENU_ITEMS) {
      if (item.requiredRole) {
        for (const role of item.requiredRole) {
          expect(ALL_ROLES).toContain(role)
        }
      }
    }
  })

  it('API_ROUTE_PERMISSIONS values only contain valid Role values', () => {
    for (const [route, roles] of Object.entries(API_ROUTE_PERMISSIONS)) {
      expect(Array.isArray(roles)).toBe(true)
      expect(roles.length).toBeGreaterThan(0)
      for (const role of roles) {
        expect(ALL_ROLES, `Invalid role "${role}" in API route "${route}"`).toContain(role)
      }
    }
  })
})
