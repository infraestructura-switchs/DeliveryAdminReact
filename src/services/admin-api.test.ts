import { afterEach, describe, expect, it, vi } from 'vitest'
import { adminApi, request } from './admin-api'

const id = 'd9428888-122b-4a3f-9e6a-710000000001'
const safeMessage = 'No se pudo completar la solicitud'
afterEach(() => vi.unstubAllGlobals())

describe('diagnóstico de la API administrativa', () => {
  it.each([
    [400, 'validation'],
    [403, 'permission'],
    [503, 'server'],
  ])('clasifica HTTP %i con referencia segura', async (status, category) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('detalle sintético privado', {
      status, headers: { 'X-Request-ID': id },
    })))
    await expect(request('/orders')).rejects.toMatchObject({ status, category, requestId: id, message: safeMessage })
  })

  it('conserva el aviso de sesión expirada y distingue el rechazo de credenciales', async () => {
    const dispatchEvent = vi.fn()
    vi.stubGlobal('window', { dispatchEvent })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))
    await expect(request('/orders')).rejects.toMatchObject({ category: 'session' })
    expect(dispatchEvent).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: 'admin-session-expired' }))
    await expect(adminApi.login('demo@example.invalid', 'synthetic')).rejects.toMatchObject({ category: 'authentication' })
    expect(dispatchEvent).toHaveBeenCalledTimes(1)
  })

  it('descarta referencias ajenas al formato de correlación', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, {
      status: 400, headers: { 'X-Request-ID': 'sensitive@example.invalid' },
    })))
    await expect(request('/orders')).rejects.toMatchObject({ requestId: undefined, message: safeMessage })
  })

  it('clasifica un rechazo de red sin conservar el mensaje original', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('sensitive@example.invalid')))
    await expect(request('/orders')).rejects.toMatchObject({ status: 0, category: 'communication', message: safeMessage })
  })

  it('mantiene el aborto voluntario de lectura', async () => {
    const aborted = new DOMException('cancelled', 'AbortError')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(aborted))
    await expect(request('/orders')).rejects.toBe(aborted)
  })
})
