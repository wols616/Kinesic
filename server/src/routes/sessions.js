const express = require('express')
const { z } = require('zod')

const { getPool, withTransaction } = require('../db')
const { requireAuth } = require('../auth/middleware')
const { asyncHandler } = require('./_utils')

const sessionsRouter = express.Router()

sessionsRouter.use(requireAuth)

sessionsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      simulator: z.string().min(1).max(100),
      metadata: z.any().optional().nullable(),
    })

    const { simulator, metadata } = schema.parse(req.body)
    const pool = getPool()

    const [result] = await pool.execute(
      `INSERT INTO simulation_sessions (user_id, simulator, metadata)
       VALUES (:userId, :simulator, :metadata)`,
      {
        userId: req.auth.userId,
        simulator,
        metadata: metadata ? JSON.stringify(metadata) : null,
      }
    )

    res.status(201).json({ id: result.insertId })
  })
)

sessionsRouter.post(
  '/:id/complete',
  asyncHandler(async (req, res) => {
    const sessionId = Number(req.params.id)

    const schema = z.object({
      finishedAt: z.string().datetime().optional(),
      metadata: z.any().optional().nullable(),
      results: z
        .array(
          z.object({
            step: z.number().int().optional().nullable(),
            questionId: z.union([z.string().max(80), z.number()]).optional().nullable(),
            response: z.any().optional().nullable(),
            score: z.number().optional().nullable(),
          })
        )
        .default([]),
    })

    const data = schema.parse(req.body)

    const out = await withTransaction(async (conn) => {
      const [sessionRows] = await conn.execute(
        `SELECT id, user_id, metadata
         FROM simulation_sessions
         WHERE id = :id
         LIMIT 1`,
        { id: sessionId }
      )

      const session = sessionRows[0]
      if (!session || session.user_id !== req.auth.userId) {
        const err = new Error('Session not found')
        err.status = 404
        err.expose = true
        throw err
      }

      const finishedAt = data.finishedAt ? new Date(data.finishedAt) : null

      // Merge metadata (existing + new)
      let mergedMetadata = null
      try {
        const existing = session.metadata ? JSON.parse(session.metadata) : null
        mergedMetadata = { ...(existing || {}), ...(data.metadata || {}) }
      } catch (_) {
        mergedMetadata = data.metadata || null
      }

      await conn.execute(
        `UPDATE simulation_sessions
         SET finished_at = COALESCE(:finishedAt, NOW()), metadata = :metadata
         WHERE id = :id`,
        {
          id: sessionId,
          finishedAt,
          metadata: mergedMetadata ? JSON.stringify(mergedMetadata) : null,
        }
      )

      if (data.results.length > 0) {
        const values = []
        const placeholders = []

        for (const item of data.results) {
          const questionId = item.questionId == null ? null : String(item.questionId).slice(0, 80)
          placeholders.push('(?, ?, ?, ?, ?)')
          values.push(
            sessionId,
            item.step ?? null,
            questionId,
            item.response !== undefined ? JSON.stringify(item.response) : null,
            item.score ?? null
          )
        }

        await conn.query(
          `INSERT INTO simulation_results (session_id, step, question_id, response, score)
           VALUES ${placeholders.join(', ')}`,
          values
        )
      }

      return { ok: true }
    })

    res.json(out)
  })
)

module.exports = { sessionsRouter }
