const express = require('express')
const { getPool } = require('../db')
const { requireAuth } = require('../auth/middleware')
const { asyncHandler, toSvIso } = require('./_utils')

const meRouter = express.Router()

meRouter.get(
  '/sessions',
  requireAuth,
  asyncHandler(async (req, res) => {
    const pool = getPool()
    const [rows] = await pool.execute(
      `SELECT id, simulator, started_at, finished_at, metadata
       FROM simulation_sessions
       WHERE user_id = :userId
       ORDER BY started_at DESC
       LIMIT 200`,
      { userId: req.auth.userId }
    )
    const sessions = (rows || []).map((s) => ({
      ...s,
      started_at: toSvIso(s.started_at),
      finished_at: toSvIso(s.finished_at),
    }))
    res.json({ sessions })
  })
)

meRouter.get(
  '/sessions/:id/results',
  requireAuth,
  asyncHandler(async (req, res) => {
    const sessionId = Number(req.params.id)
    const pool = getPool()

    const [sessionRows] = await pool.execute(
      `SELECT id, user_id, simulator, started_at, finished_at, metadata
       FROM simulation_sessions
       WHERE id = :id
       LIMIT 1`,
      { id: sessionId }
    )

    const session = sessionRows[0]
    if (!session || session.user_id !== req.auth.userId) {
      return res.status(404).json({ error: 'Session not found' })
    }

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

module.exports = { meRouter }
