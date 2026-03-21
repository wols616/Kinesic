import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/http'
import { useAuth } from '../auth/AuthContext'

export default function AdminDashboard() {
  const { token } = useAuth()
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let mounted = true
    async function run() {
      try {
        const data = await apiFetch('/admin/reports/summary', { token })
        if (mounted) setSummary(data)
      } catch (err) {
        if (mounted) setError(err.message)
      }
    }
    run()
    return () => {
      mounted = false
    }
  }, [token])

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="panel-bg p-5">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm muted">Acceso rápido a gestión, resultados y reportes.</p>
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500/40 rounded-lg p-3 text-sm danger-text">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Link to="/admin/users" className="panel-bg p-4 hover:bg-black/20 transition-colors">
          <p className="text-xs muted uppercase tracking-wide">Usuarios</p>
          <p className="text-sm">CRUD + credenciales</p>
        </Link>
        <Link to="/admin/sessions" className="panel-bg p-4 hover:bg-black/20 transition-colors">
          <p className="text-xs muted uppercase tracking-wide">Tests</p>
          <p className="text-sm">Ver quién los hizo y resultados</p>
        </Link>
        <Link to="/admin/reports" className="panel-bg p-4 hover:bg-black/20 transition-colors">
          <p className="text-xs muted uppercase tracking-wide">Reportes</p>
          <p className="text-sm">Gráficas (últimos 30 días)</p>
        </Link>
      </div>

      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="panel-bg p-4">
            <p className="text-xs muted uppercase tracking-wide">Promedio score</p>
            <p className="text-2xl font-bold text-emerald-300">
              {summary.avgScore ? Number(summary.avgScore).toFixed(1) : '—'}
            </p>
          </div>
          <div className="panel-bg p-4">
            <p className="text-xs muted uppercase tracking-wide">Días con actividad</p>
            <p className="text-2xl font-bold text-emerald-300">
              {Array.isArray(summary.sessionsByDay) ? summary.sessionsByDay.length : '—'}
            </p>
          </div>
          <div className="panel-bg p-4">
            <p className="text-xs muted uppercase tracking-wide">Top usuarios</p>
            <p className="text-2xl font-bold text-emerald-300">
              {Array.isArray(summary.topUsers) ? summary.topUsers.length : '—'}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
