import { beforeEach, describe, expect, it, vi } from 'vitest'

const { keycloakMock } = vi.hoisted(() => ({
  keycloakMock: {
    authenticated: false,
    token: undefined as string | undefined,
    updateToken: vi.fn(async () => true),
  },
}))

vi.mock('../keycloak', () => ({
  default: keycloakMock,
}))

import { clearRentAccessKey, rentDashboardApi, setRentAccessKey } from './api'

describe('rent api auth headers', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    keycloakMock.authenticated = false
    keycloakMock.token = undefined

    const store = new Map<string, string>()
    const localStorageMock = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v) },
      removeItem: (k: string) => { store.delete(k) },
    }
    vi.stubGlobal('localStorage', localStorageMock)
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({}),
    })))
    clearRentAccessKey()
  })

  it('prefers bearer token when keycloak session exists', async () => {
    keycloakMock.authenticated = true
    keycloakMock.token = 'jwt-token'

    await rentDashboardApi.getMe()

    const [, options] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    const headers = (options?.headers ?? {}) as Record<string, string>
    expect(headers.Authorization).toBe('Bearer jwt-token')
    expect(headers['X-Rent-Access-Key']).toBeUndefined()
  })

  it('falls back to legacy access key only when bearer is unavailable', async () => {
    setRentAccessKey('RAK-123')

    await rentDashboardApi.getMe()

    const [, options] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    const headers = (options?.headers ?? {}) as Record<string, string>
    expect(headers['X-Rent-Access-Key']).toBe('RAK-123')
    expect(headers.Authorization).toBeUndefined()
  })
})
