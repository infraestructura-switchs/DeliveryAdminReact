import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { adminApi, ApiError } from '../services/admin-api'
import type { AdminSession } from '../services/admin-api'

type AuthState = { session: AdminSession | null; loading: boolean; unavailable: boolean;
  login: (username: string, password: string) => Promise<AdminSession>; logout: () => Promise<void> }
const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AdminSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    adminApi.session(controller.signal).then(s => { if (!controller.signal.aborted) setSession(s) })
      .catch((error: unknown) => { if (!controller.signal.aborted) setUnavailable(!(error instanceof ApiError && error.status === 401)) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [])
  useEffect(() => {
    const expire = () => setSession(null)
    window.addEventListener('admin-session-expired', expire)
    const timer = session ? window.setTimeout(expire, Math.max(0, session.expiresAt - Date.now())) : undefined
    return () => { window.removeEventListener('admin-session-expired', expire); if (timer !== undefined) window.clearTimeout(timer) }
  }, [session])
  async function login(username: string, password: string) {
    const result = await adminApi.login(username, password)
    setSession(result); setUnavailable(false)
    return result
  }
  async function logout() {
    if (!session) return
    try { await adminApi.logout(session.csrf) }
    catch (error: unknown) { if (!(error instanceof ApiError && error.status === 401)) throw error }
    setSession(null)
  }
  return <AuthContext.Provider value={{ session, loading, unavailable, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('AuthProvider requerido')
  return context
}
