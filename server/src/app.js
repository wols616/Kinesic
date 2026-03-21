const express = require('express')
const cors = require('cors')
const morgan = require('morgan')

const { authRouter } = require('./routes/auth')
const { adminUsersRouter } = require('./routes/adminUsers')
const { sessionsRouter } = require('./routes/sessions')
const { adminSessionsRouter } = require('./routes/adminSessions')
const { adminReportsRouter } = require('./routes/adminReports')
const { meRouter } = require('./routes/me')

function createApp() {
  const app = express()

  app.use(
    cors({
      origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
      credentials: true,
    })
  )

  app.use(express.json({ limit: '10mb' }))
  app.use(morgan('dev'))

  app.get('/health', (req, res) => res.json({ ok: true }))

  app.use('/api/auth', authRouter)
  app.use('/api/me', meRouter)

  app.use('/api/admin/users', adminUsersRouter)
  app.use('/api/admin/sessions', adminSessionsRouter)
  app.use('/api/admin/reports', adminReportsRouter)

  app.use('/api/sessions', sessionsRouter)

  // 404
  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' })
  })

  // Error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    // Zod validation errors -> 400
    if (err && err.name === 'ZodError') {
      const issues = Array.isArray(err.issues)
        ? err.issues.map((i) => ({ path: i.path?.join('.') || '', message: i.message }))
        : []
      return res.status(400).json({ error: 'Datos inválidos', issues })
    }

    // Normalize common DB errors
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Email o username ya existe' })
    }

    if (err && (err.code === 'ER_BAD_NULL_ERROR' || err.code === 'ER_DATA_TOO_LONG')) {
      return res.status(400).json({ error: 'Datos inválidos' })
    }

    const status = err.status || 500
    const message = err.expose ? err.message : 'Internal server error'
    if (process.env.NODE_ENV !== 'test') {
      // eslint-disable-next-line no-console
      console.error(err)
    }
    res.status(status).json({ error: message })
  })

  return app
}

module.exports = { createApp }
