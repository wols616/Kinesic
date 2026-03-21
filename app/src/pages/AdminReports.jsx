import React, { useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../api/http'
import { useAuth } from '../auth/AuthContext'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export default function AdminReports() {
  const { token } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let mounted = true
    async function run() {
      setError(null)
      try {
        const res = await apiFetch('/admin/reports/summary', { token })
        if (mounted) setData(res)
      } catch (err) {
        if (mounted) setError(err.message)
      }
    }
    run()
    return () => {
      mounted = false
    }
  }, [token])

  const sessionsByDay = useMemo(() => {
    const raw = data?.sessionsByDay || []
    return raw.map((x) => ({ day: String(x.day), sessions: Number(x.sessions) }))
  }, [data])

  const sessionsBySimulator = useMemo(() => {
    const raw = data?.sessionsBySimulator || []
    return raw.map((x) => ({ simulator: String(x.simulator), sessions: Number(x.sessions) }))
  }, [data])

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="panel-bg p-5">
        <h1 className="text-2xl font-semibold">Gráficas y reportes</h1>
        <p className="text-sm muted">Resumen de actividad (últimos 30 días).</p>
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500/40 rounded-lg p-3 text-sm danger-text">{error}</div>
      )}

      {data && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="panel-bg p-4">
            <p className="text-xs muted uppercase tracking-wide">Promedio score</p>
            <p className="text-2xl font-bold text-emerald-300">
              {data.avgScore ? Number(data.avgScore).toFixed(1) : '—'}
            </p>
          </div>
          <div className="panel-bg p-4">
            <p className="text-xs muted uppercase tracking-wide">Simuladores activos</p>
            <p className="text-2xl font-bold text-emerald-300">{sessionsBySimulator.length}</p>
          </div>
          <div className="panel-bg p-4">
            <p className="text-xs muted uppercase tracking-wide">Top usuarios</p>
            <p className="text-2xl font-bold text-emerald-300">{(data.topUsers || []).length}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel-bg p-4">
          <p className="text-xs uppercase tracking-wide muted mb-2">Sesiones por día</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sessionsByDay}>
                <CartesianGrid stroke="var(--accent-soft)" />
                <XAxis dataKey="day" tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{ background: 'var(--bg-soft)', border: '1px solid var(--accent-soft)' }}
                  labelStyle={{ color: 'var(--accent)' }}
                />
                <Line type="monotone" dataKey="sessions" stroke="var(--accent)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel-bg p-4">
          <p className="text-xs uppercase tracking-wide muted mb-2">Sesiones por simulador</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sessionsBySimulator}>
                <CartesianGrid stroke="var(--accent-soft)" />
                <XAxis dataKey="simulator" tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{ background: 'var(--bg-soft)', border: '1px solid var(--accent-soft)' }}
                  labelStyle={{ color: 'var(--accent)' }}
                />
                <Bar dataKey="sessions" fill="var(--accent)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {data?.topUsers && (
        <div className="panel-bg p-4">
          <p className="text-xs uppercase tracking-wide muted mb-2">Top usuarios (sesiones)</p>
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="text-xs muted">
                <tr className="text-left">
                  <th className="py-2 pr-3">Username</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Sesiones</th>
                </tr>
              </thead>
              <tbody>
                {data.topUsers.map((u) => (
                  <tr key={u.id} className="border-t border-soft">
                    <td className="py-2 pr-3">{u.username}</td>
                    <td className="py-2 pr-3">{u.email}</td>
                    <td className="py-2 pr-3">{u.sessions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
