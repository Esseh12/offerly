import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, clearAccessToken, refreshSession, setSessionLostHandler } from './api'
import { AuthContext, type AuthState } from './auth-context'
import type { User } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthState['status']>('loading')

  const signOutLocally = useCallback(() => {
    clearAccessToken()
    setUser(null)
    setStatus('signed-out')
    queryClient.clear()
  }, [queryClient])

  useEffect(() => setSessionLostHandler(signOutLocally), [signOutLocally])

  // Restore a session from the refresh cookie on page load.
  useEffect(() => {
    let cancelled = false
    refreshSession()
      .then((ok) => (ok ? api.me() : null))
      .then((me) => {
        if (cancelled) return
        setUser(me)
        setStatus(me ? 'signed-in' : 'signed-out')
      })
      .catch(() => !cancelled && setStatus('signed-out'))
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    await api.login(email, password)
    setUser(await api.me())
    setStatus('signed-in')
  }, [])

  const register = useCallback(
    async (email: string, password: string, fullName: string | null) => {
      await api.register(email, password, fullName)
      await login(email, password)
    },
    [login],
  )

  const logout = useCallback(async () => {
    await api.logout()
    signOutLocally()
  }, [signOutLocally])

  const value = useMemo(
    () => ({ user, status, login, register, logout, setUser }),
    [user, status, login, register, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
