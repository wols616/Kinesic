import React from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

function linkClass({ isActive }) {
  return [
    'block px-3 py-2 rounded-lg text-sm transition-colors pill-tab',
    isActive ? 'pill-tab-active' : 'pill-tab-inactive hover:bg-black/20',
  ].join(' ')
}

export default function Shell({ title, links }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="app-shell">
      <header className="app-header px-3 sm:px-4 md:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-white flex items-center justify-center overflow-hidden shrink-0">
            <img src="/logo.png" alt="Kinesic" className="h-full w-full object-contain" />
          </div>
          <div className="min-w-0">
            <p className="uppercase tracking-[0.18em] text-[11px] text-emerald-200">Kinesic</p>
            <p className="text-xs muted truncate">{title}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <p className="text-xs muted hidden sm:block">
            {user?.username} ({user?.role})
          </p>
          <button
            onClick={() => {
              logout()
              navigate('/login', { replace: true })
            }}
            className="btn-ghost px-4 py-2 text-xs"
          >
            Salir
          </button>
        </div>
      </header>

      <div className="app-main">
        <aside className="app-sidebar w-64 hidden md:block p-3 overflow-auto">
          <nav className="space-y-1">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={linkClass} end={l.end}>
                {l.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="app-content flex-1 px-3 sm:px-4 md:px-8 py-4 sm:py-5 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
