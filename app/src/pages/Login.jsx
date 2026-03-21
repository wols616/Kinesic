import React, { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const from = location.state?.from?.pathname

  const onSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const user = await login({ identifier, password })
      if (from) {
        navigate(from, { replace: true })
      } else {
        navigate(user.role === 'admin' ? '/admin/dashboard' : '/app/test', { replace: true })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header px-3 sm:px-4 md:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-white flex items-center justify-center overflow-hidden shrink-0">
            <img src="/logo.png" alt="Kinesic" className="h-full w-full object-contain" />
          </div>
          <div>
            <p className="uppercase tracking-[0.18em] text-[11px] text-emerald-200">Kinesic</p>
            <p className="text-xs muted">Ingreso</p>
          </div>
        </div>
      </header>

      <main className="app-content flex-1 px-3 sm:px-4 md:px-8 py-6 overflow-auto">
        <div className="max-w-md mx-auto">
          <div className="panel-bg p-6 space-y-4">
            <div>
              <h1 className="text-2xl font-semibold">Iniciar sesión</h1>
              <p className="text-sm muted">Usa tu email o username.</p>
            </div>

            {error && (
              <div className="bg-red-500/20 border border-red-500/40 rounded-lg p-3 text-sm danger-text">
                {error}
              </div>
            )}

            <form onSubmit={onSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs uppercase tracking-wide muted">Email o username</label>
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
                  autoComplete="username"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs uppercase tracking-wide muted">Password</label>
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type="password"
                  className="w-full bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
                  autoComplete="current-password"
                />
              </div>

              <button
                disabled={submitting}
                className="btn-primary w-full py-2 disabled:opacity-50 disabled:cursor-not-allowed"
                type="submit"
              >
                {submitting ? 'Ingresando…' : 'Entrar'}
              </button>
            </form>

            <p className="text-xs muted">
              Si no tienes credenciales, pídeles al administrador que te cree un usuario.
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
