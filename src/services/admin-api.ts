export type AdminRole = 1 | 2 | 3 | 4 | 5
export type AdminSession = { role: AdminRole; csrf: string; expiresAt: number }
export type CityRate = { serial: number; baseValue: string | null; additional: string | null
  startDate: string | null; endDate: string | null; city: string | null; published: boolean }

export class ApiError extends Error {
  constructor(readonly status: number) { super('No se pudo completar la solicitud') }
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch('/api'+path, { ...options, credentials: 'same-origin',
    headers: { ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...options.headers } })
  if (!response.ok) {
    if (response.status === 401 && path !== '/session') window.dispatchEvent(new Event('admin-session-expired'))
    throw new ApiError(response.status)
  }
  return response.status === 204 ? undefined as T : await response.json() as T
}

export const adminApi = {
  session: (signal?: AbortSignal) => request<AdminSession>('/session', { signal }),
  login: (username: string, password: string) => request<AdminSession>('/session', { method: 'POST', body: JSON.stringify({ username, password }) }),
  logout: (csrf: string) => request<void>('/session', { method: 'DELETE', headers: { 'X-CSRF-Token': csrf } }),
  cityRates: (signal?: AbortSignal) => request<CityRate[]>('/rates/cities', { signal }),
}
