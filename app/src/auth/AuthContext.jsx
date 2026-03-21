import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../api/http'

const AuthContext = createContext(null)

const STORAGE_KEY = 'kinesic_auth'

function readStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch (_) {
    return null
  }
}

function writeStored(value) {
  if (!value) {
    localStorage.removeItem(STORAGE_KEY)
    return
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
}

export function AuthProvider({ children }) {
  const stored = readStored()
  const [token, setToken] = useState(stored?.token || null)
  const [user, setUser] = useState(stored?.user || null)
  const [loading, setLoading] = useState(Boolean(stored?.token))

  const refreshMe = useCallback(async (tkn) => {
    const me = await apiFetch('/auth/me', { token: tkn })
    setUser(me)
    writeStored({ token: tkn, user: me })
    return me
  }, [])

  useEffect(() => {
    let cancelled = false
    async function run() {
      if (!token) {
        setLoading(false)
        return
      }
      try {
        await refreshMe(token)
      } catch (_) {
        if (!cancelled) {
          setToken(null)
          setUser(null)
          writeStored(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [token, refreshMe])

  const login = useCallback(async ({ identifier, password }) => {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: { identifier, password },
    })
    setToken(data.token)
    setUser(data.user)
    writeStored({ token: data.token, user: data.user })
    return data.user
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    writeStored(null)
  }, [])

  const value = useMemo(
    () => ({ token, user, loading, login, logout, refreshMe }),
    [token, user, loading, login, logout, refreshMe]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
