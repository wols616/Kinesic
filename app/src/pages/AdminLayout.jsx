import React from 'react'
import Shell from './Shell'

export default function AdminLayout() {
  return (
    <Shell
      title="Panel Admin"
      links={[
        { to: '/admin/dashboard', label: 'Dashboard', end: true },
        { to: '/admin/users', label: 'Usuarios' },
        { to: '/admin/sessions', label: 'Tests y resultados' },
        { to: '/admin/reports', label: 'Gráficas y reportes' },
        { to: '/admin/test', label: 'Tomar test' },
      ]}
    />
  )
}
