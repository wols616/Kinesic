const express = require('express')
const { z } = require('zod')

const { getPool } = require('../db')
const { verifyPassword } = require('../auth/passwords')
const { signAccessToken } = require('../auth/jwt')
const { requireAuth } = require('../auth/middleware')
const { asyncHandler, toSvIso } = require('./_utils')

const authRouter = express.Router()

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      identifier: z.string().min(1), // email o username
      password: z.string().min(1),
    })

    const { identifier, password } = schema.parse(req.body)

    const pool = getPool()
    const [rows] = await pool.execute(
      `SELECT id, email, username, password_hash, full_name, role
       FROM users
       WHERE email = :identifier OR username = :identifier
       LIMIT 1`,
      { identifier }
    )

    const user = rows[0]
    if (!user) return res.status(401).json({ error: 'Credenciales inválidas' })

    const ok = await verifyPassword(password, user.password_hash)
    if (!ok) return res.status(401).json({ error: 'Credenciales inválidas' })

    const token = signAccessToken(user)

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        fullName: user.full_name,
        role: user.role,
      },
    })
  })
)

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const pool = getPool()
    const [rows] = await pool.execute(
      `SELECT id, email, username, full_name, role, created_at
       FROM users
       WHERE id = :id
       LIMIT 1`,
      { id: req.auth.userId }
    )

    const user = rows[0]
    if (!user) return res.status(404).json({ error: 'User not found' })

    res.json({
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
      createdAt: toSvIso(user.created_at),
    })
  })
)

module.exports = { authRouter }
