export type AdminRole = 1 | 2 | 3 | 4 | 5
export type AdminSession = { role: AdminRole; csrf: string; expiresAt: number }
export type CityRate = { serial: number; baseValue: string | null; additional: string | null
  startDate: string | null; endDate: string | null; city: string | null; published: boolean }

export type ApiErrorCategory = 'validation' | 'authentication' | 'session' |
  'permission' | 'communication' | 'server' | 'request'

const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function errorCategory(status: number, credentials: boolean): ApiErrorCategory {
  if (status === 0) return 'communication'
  if (status === 400 || status === 422) return 'validation'
  if (status === 401) return credentials ? 'authentication' : 'session'
  if (status === 403) return 'permission'
  if (status >= 500) return 'server'
  return 'request'
}

export class ApiError extends Error {
  readonly category: ApiErrorCategory
  readonly requestId?: string

  constructor(readonly status: number, requestId?: string | null, credentials = false) {
    super('No se pudo completar la solicitud')
    this.category = errorCategory(status, credentials)
    if (requestId?.length === 36 && requestIdPattern.test(requestId)) this.requestId = requestId
  }
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch('/api'+path, { ...options, credentials: 'same-origin',
      headers: { ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...options.headers } })
  } catch (cause) {
    if (options.signal?.aborted || (cause instanceof DOMException && cause.name === 'AbortError')) throw cause
    throw new ApiError(0)
  }
  const requestId = response.headers.get('X-Request-ID')
  if (!response.ok) {
    if (response.status === 401 && path !== '/session') window.dispatchEvent(new Event('admin-session-expired'))
    throw new ApiError(response.status, requestId, path === '/session' && options.method === 'POST')
  }
  if (response.status === 204) return undefined as T
  try {
    return await response.json() as T
  } catch (cause) {
    if (options.signal?.aborted || (cause instanceof DOMException && cause.name === 'AbortError')) throw cause
    throw new ApiError(0, requestId)
  }
}

export const adminApi = {
  session: (signal?: AbortSignal) => request<AdminSession>('/session', { signal }),
  login: (username: string, password: string) => request<AdminSession>('/session', { method: 'POST', body: JSON.stringify({ username, password }) }),
  logout: (csrf: string) => request<void>('/session', { method: 'DELETE', headers: { 'X-CSRF-Token': csrf } }),
  cityRates: (signal?: AbortSignal) => request<CityRate[]>('/rates/cities', { signal }),
}
