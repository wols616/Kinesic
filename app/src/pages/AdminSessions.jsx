import React, { useEffect, useState } from 'react'
import { apiFetch } from '../api/http'
import { useAuth } from '../auth/AuthContext'

function safeJsonParse(value) {
  if (!value) return null
  if (typeof value === 'object') return value
  try {
    return JSON.parse(value)
  } catch (_) {
    return null
  }
}

function formatSvDateTime(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleString('es-SV', { timeZone: 'America/El_Salvador' })
}

export default function AdminSessions() {
  const { token } = useAuth()

  const [sessions, setSessions] = useState([])
  const [selected, setSelected] = useState(null)
  const [results, setResults] = useState([])
  const [error, setError] = useState(null)

  useEffect(() => {
    let mounted = true
    async function run() {
      setError(null)
      try {
        const data = await apiFetch('/admin/sessions', { token })
        if (!mounted) return
        setSessions(data.sessions || [])
      } catch (err) {
        if (!mounted) return
        setError(err.message)
      }
    }
    run()
    return () => {
      mounted = false
    }
  }, [token])

  const openSession = async (id) => {
    setError(null)
    try {
      const data = await apiFetch(`/admin/sessions/${id}/results`, { token })
      setSelected(data.session)
      setResults(data.results || [])
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="panel-bg p-5">
        <h1 className="text-2xl font-semibold">Tests y resultados</h1>
        <p className="text-sm muted">Ver quién hizo cada test y sus resultados.</p>
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500/40 rounded-lg p-3 text-sm danger-text">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel-bg p-4">
          <p className="text-xs uppercase tracking-wide muted mb-2">Sesiones</p>
          <div className="space-y-2 max-h-[60vh] overflow-auto">
            {sessions.map((s) => {
              const meta = safeJsonParse(s.metadata)
              return (
                <button
                  key={s.id}
                  onClick={() => openSession(s.id)}
                  className="w-full text-left bg-black/20 border border-soft rounded-lg p-3 hover:bg-black/30 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">#{s.id} — {s.username}</p>
                      <p className="text-xs muted">{s.email}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs muted">{s.simulator}</p>
                      <p className="text-[11px] muted">{formatSvDateTime(s.started_at)}</p>
                    </div>
                  </div>
                  {meta?.profileName && <p className="text-xs muted mt-2">Perfil: {meta.profileName}</p>}
                </button>
              )
            })}
            {sessions.length === 0 && <p className="text-sm muted">Sin sesiones aún.</p>}
          </div>
        </div>

        <div className="panel-bg p-4">
          <p className="text-xs uppercase tracking-wide muted mb-2">Detalle</p>
          {!selected ? (
            <p className="text-sm muted">Selecciona una sesión.</p>
          ) : (
            <div className="space-y-3">
              <div className="bg-black/20 border border-soft rounded-lg p-3">
                <p className="text-sm font-medium">Sesión #{selected.id}</p>
                <p className="text-xs muted">Usuario: {selected.username} ({selected.email})</p>
                <p className="text-xs muted">Simulador: {selected.simulator}</p>
              </div>

              <div className="space-y-2 max-h-[55vh] overflow-auto">
                {results.map((r) => {
                  const resp = safeJsonParse(r.response)
                  return (
                    <div key={r.id} className="bg-black/20 border border-soft rounded-lg p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium">Paso {r.step || '—'} — {r.question_id || ''}</p>
                        <p className="text-sm text-emerald-300 font-semibold">{r.score != null ? `${Number(r.score).toFixed(1)}` : '—'}</p>
                      </div>
                      {resp?.questionText && <p className="text-xs muted mt-1">{resp.questionText}</p>}
                      {resp?.geminiAnalysis?.feedback_conciso && (
                        <p className="text-xs muted mt-2 italic">{resp.geminiAnalysis.feedback_conciso}</p>
                      )}
                    </div>
                  )
                })}
                {results.length === 0 && <p className="text-sm muted">Sin resultados guardados.</p>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
