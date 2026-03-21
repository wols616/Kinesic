const express = require('express')

const { getPool } = require('../db')
const { requireAuth, requireRole } = require('../auth/middleware')
const { asyncHandler } = require('./_utils')

const adminReportsRouter = express.Router()

adminReportsRouter.use(requireAuth, requireRole('admin'))

adminReportsRouter.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const pool = getPool()

    // Últimos 30 días
    const [sessionsByDay] = await pool.execute(
      `SELECT DATE(started_at) AS day, COUNT(*) AS sessions
       FROM simulation_sessions
       WHERE started_at >= (NOW() - INTERVAL 30 DAY)
       GROUP BY DATE(started_at)
       ORDER BY day ASC`
    )

    const [sessionsBySimulator] = await pool.execute(
      `SELECT simulator, COUNT(*) AS sessions
       FROM simulation_sessions
       WHERE started_at >= (NOW() - INTERVAL 30 DAY)
       GROUP BY simulator
       ORDER BY sessions DESC
       LIMIT 20`
    )

    const [avgScore] = await pool.execute(
      `SELECT AVG(r.score) AS avgScore
       FROM simulation_results r
       JOIN simulation_sessions s ON s.id = r.session_id
       WHERE s.started_at >= (NOW() - INTERVAL 30 DAY)
         AND r.score IS NOT NULL`
    )

    const [topUsers] = await pool.execute(
      `SELECT u.id, u.username, u.email, COUNT(*) AS sessions
       FROM simulation_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.started_at >= (NOW() - INTERVAL 30 DAY)
       GROUP BY u.id
       ORDER BY sessions DESC
       LIMIT 10`
    )

    res.json({
      sessionsByDay,
      sessionsBySimulator,
      avgScore: avgScore[0]?.avgScore ?? null,
      topUsers,
    })
  })
)

module.exports = { adminReportsRouter }
