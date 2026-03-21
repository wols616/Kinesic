import React from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import { RequireAuth } from './auth/RequireAuth'

import Login from './pages/Login'
import AdminLayout from './pages/AdminLayout'
import ClientLayout from './pages/ClientLayout'

import AdminDashboard from './pages/AdminDashboard'
import AdminUsers from './pages/AdminUsers'
import AdminSessions from './pages/AdminSessions'
import AdminReports from './pages/AdminReports'
import AdminTest from './pages/AdminTest'

import ClientTest from './pages/ClientTest'
import ClientHistory from './pages/ClientHistory'

function HomeRedirect() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="max-w-xl mx-auto p-6">
        <div className="panel-bg p-6">
          <p className="text-sm muted">Cargando…</p>
        </div>
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/app/test'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<Login />} />

      <Route element={<RequireAuth roles={['admin']} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="sessions" element={<AdminSessions />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="test" element={<AdminTest />} />
        </Route>
      </Route>

      <Route element={<RequireAuth roles={['cliente']} />}>
        <Route path="/app" element={<ClientLayout />}>
          <Route index element={<Navigate to="/app/test" replace />} />
          <Route path="test" element={<ClientTest />} />
          <Route path="history" element={<ClientHistory />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
