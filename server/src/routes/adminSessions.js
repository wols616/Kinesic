const express = require('express')

const { getPool } = require('../db')
const { requireAuth, requireRole } = require('../auth/middleware')
const { asyncHandler, toSvIso } = require('./_utils')

const adminSessionsRouter = express.Router()

adminSessionsRouter.use(requireAuth, requireRole('admin'))

adminSessionsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const pool = getPool()

    const [rows] = await pool.execute(
      `SELECT s.id, s.user_id, s.simulator, s.started_at, s.finished_at, s.metadata,
              u.email, u.username, u.full_name
       FROM simulation_sessions s
       JOIN users u ON u.id = s.user_id
       ORDER BY s.started_at DESC
       LIMIT 500`
    )

    const sessions = (rows || []).map((s) => ({
      ...s,
      started_at: toSvIso(s.started_at),
      finished_at: toSvIso(s.finished_at),
    }))

    res.json({ sessions })
  })
)

adminSessionsRouter.get(
  '/:id/results',
  asyncHandler(async (req, res) => {
    const sessionId = Number(req.params.id)
    const pool = getPool()

    const [sessionRows] = await pool.execute(
      `SELECT s.id, s.user_id, s.simulator, s.started_at, s.finished_at, s.metadata,
              u.email, u.username, u.full_name
       FROM simulation_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = :id
       LIMIT 1`,
      { id: sessionId }
    )

    const session = sessionRows[0]
    if (!session) return res.status(404).json({ error: 'Session not found' })

    const [results] = await pool.execute(
      `SELECT id, step, question_id, response, score, created_at
       FROM simulation_results
       WHERE session_id = :sessionId
       ORDER BY step ASC, id ASC`,
      { sessionId }
    )

    res.json({
      session: {
        ...session,
        started_at: toSvIso(session.started_at),
        finished_at: toSvIso(session.finished_at),
      },
      results: (results || []).map((r) => ({
        ...r,
        created_at: toSvIso(r.created_at),
      })),
    })
  })
)

module.exports = { adminSessionsRouter }
