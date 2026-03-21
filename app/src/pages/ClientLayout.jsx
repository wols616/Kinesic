import React from 'react'
import Shell from './Shell'

export default function ClientLayout() {
  return (
    <Shell
      title="Panel Usuario"
      links={[
        { to: '/app/test', label: 'Tomar test', end: true },
        { to: '/app/history', label: 'Mis resultados' },
      ]}
    />
  )
}
