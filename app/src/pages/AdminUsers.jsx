import React, { useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../api/http'
import { useAuth } from '../auth/AuthContext'

export default function AdminUsers() {
  const { token } = useAuth()

  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [form, setForm] = useState({ email: '', username: '', fullName: '', role: 'cliente' })
  const [creating, setCreating] = useState(false)
  const [createdCredentials, setCreatedCredentials] = useState(null)

  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState({ email: '', username: '', fullName: '', role: 'cliente', password: '' })

  const sorted = useMemo(() => users, [users])

  const load = async () => {
    setError(null)
    setLoading(true)
    try {
      const data = await apiFetch('/admin/users', { token })
      setUsers(data.users || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const createUser = async (e) => {
    e.preventDefault()
    setCreating(true)
    setError(null)
    setCreatedCredentials(null)

    try {
      const data = await apiFetch('/admin/users', {
        method: 'POST',
        token,
        body: {
          email: form.email,
          username: form.username,
          fullName: form.fullName || null,
          role: form.role,
        },
      })

      setCreatedCredentials(data.credentials)
      setForm({ email: '', username: '', fullName: '', role: 'cliente' })
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setCreating(false)
    }
  }

  const beginEdit = (u) => {
    setEditingId(u.id)
    setEditForm({
      email: u.email,
      username: u.username,
      fullName: u.full_name || '',
      role: u.role,
      password: '',
    })
  }

  const saveEdit = async () => {
    setError(null)
    try {
      const payload = {
        email: editForm.email,
        username: editForm.username,
        fullName: editForm.fullName || null,
        role: editForm.role,
      }
      if (editForm.password) payload.password = editForm.password

      await apiFetch(`/admin/users/${editingId}`, {
        method: 'PUT',
        token,
        body: payload,
      })

      setEditingId(null)
      setEditForm({ email: '', username: '', fullName: '', role: 'cliente', password: '' })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const removeUser = async (id) => {
    if (!confirm('¿Eliminar usuario? Esta acción no se puede deshacer.')) return
    setError(null)
    try {
      await apiFetch(`/admin/users/${id}`, { method: 'DELETE', token })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="panel-bg p-5">
        <h1 className="text-2xl font-semibold">Usuarios</h1>
        <p className="text-sm muted">Crear, editar, eliminar y generar credenciales.</p>
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500/40 rounded-lg p-3 text-sm danger-text">
          {error}
        </div>
      )}

      <div className="panel-bg p-4">
        <p className="text-xs uppercase tracking-wide muted mb-2">Crear usuario</p>
        <form onSubmit={createUser} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            placeholder="email"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            className="bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
          />
          <input
            placeholder="username"
            value={form.username}
            onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
            className="bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
          />
          <input
            placeholder="nombre completo (opcional)"
            value={form.fullName}
            onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
            className="bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
          />
          <select
            value={form.role}
            onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
            className="bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
          >
            <option value="cliente">cliente</option>
            <option value="admin">admin</option>
          </select>

          <div className="md:col-span-4">
            <button disabled={creating} className="btn-primary px-4 py-2 disabled:opacity-50" type="submit">
              {creating ? 'Creando…' : 'Crear y generar credenciales'}
            </button>
          </div>
        </form>

        {createdCredentials && (
          <div className="mt-4 bg-black/20 border border-soft rounded-lg p-3">
            <p className="text-xs uppercase tracking-wide muted mb-2">Credenciales generadas</p>
            <div className="text-sm space-y-1">
              <p>
                <span className="muted">Email:</span> {createdCredentials.email}
              </p>
              <p>
                <span className="muted">Username:</span> {createdCredentials.username}
              </p>
              <p>
                <span className="muted">Password:</span> <span className="font-semibold">{createdCredentials.password}</span>
              </p>
            </div>
            <p className="text-xs muted mt-2">Guárdala ahora: el password no se puede volver a ver.</p>
          </div>
        )}
      </div>

      <div className="panel-bg p-4">
        <p className="text-xs uppercase tracking-wide muted mb-2">Lista</p>

        {loading ? (
          <p className="text-sm muted">Cargando…</p>
        ) : (
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="text-xs muted">
                <tr className="text-left">
                  <th className="py-2 pr-3">Usuario</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Rol</th>
                  <th className="py-2 pr-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((u) => (
                  <tr key={u.id} className="border-t border-soft">
                    <td className="py-2 pr-3">
                      <div className="font-medium">{u.username}</div>
                      <div className="text-xs muted">{u.full_name || '—'}</div>
                    </td>
                    <td className="py-2 pr-3">{u.email}</td>
                    <td className="py-2 pr-3">{u.role}</td>
                    <td className="py-2 pr-3">
                      <div className="flex flex-wrap gap-2">
                        <button className="btn-ghost px-3 py-1 text-xs" onClick={() => beginEdit(u)}>
                          Editar
                        </button>
                        <button className="btn-ghost px-3 py-1 text-xs" onClick={() => removeUser(u.id)}>
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editingId && (
        <div className="panel-bg p-4">
          <p className="text-xs uppercase tracking-wide muted mb-2">Editar usuario #{editingId}</p>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <input
              value={editForm.email}
              onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
              className="bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
              placeholder="email"
            />
            <input
              value={editForm.username}
              onChange={(e) => setEditForm((p) => ({ ...p, username: e.target.value }))}
              className="bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
              placeholder="username"
            />
            <input
              value={editForm.fullName}
              onChange={(e) => setEditForm((p) => ({ ...p, fullName: e.target.value }))}
              className="bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
              placeholder="full name"
            />
            <select
              value={editForm.role}
              onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value }))}
              className="bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
            >
              <option value="cliente">cliente</option>
              <option value="admin">admin</option>
            </select>
            <input
              value={editForm.password}
              onChange={(e) => setEditForm((p) => ({ ...p, password: e.target.value }))}
              className="bg-black/20 border border-soft rounded-lg px-3 py-2 text-sm"
              placeholder="nuevo password (opcional)"
              type="password"
            />
          </div>

          <div className="flex gap-2 mt-3">
            <button className="btn-primary px-4 py-2" onClick={saveEdit}>
              Guardar
            </button>
            <button
              className="btn-ghost px-4 py-2"
              onClick={() => {
                setEditingId(null)
                setEditForm({ email: '', username: '', fullName: '', role: 'cliente', password: '' })
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
