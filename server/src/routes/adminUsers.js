const express = require('express')
const { z } = require('zod')

const { getPool } = require('../db')
const { requireAuth, requireRole } = require('../auth/middleware')
const { hashPassword, generatePassword } = require('../auth/passwords')
const { asyncHandler, toSvIso } = require('./_utils')

const adminUsersRouter = express.Router()

adminUsersRouter.use(requireAuth, requireRole('admin'))

adminUsersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const pool = getPool()
    const [rows] = await pool.execute(
      `SELECT id, email, username, full_name, role, created_at
       FROM users
       ORDER BY created_at DESC
       LIMIT 500`
    )
    const users = (rows || []).map((u) => ({ ...u, created_at: toSvIso(u.created_at) }))
    res.json({ users })
  })
)

adminUsersRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id)
    const pool = getPool()
    const [rows] = await pool.execute(
      `SELECT id, email, username, full_name, role, created_at
       FROM users
       WHERE id = :id
       LIMIT 1`,
      { id }
    )
    const user = rows[0]
    if (!user) return res.status(404).json({ error: 'User not found' })
    res.json({ user: { ...user, created_at: toSvIso(user.created_at) } })
  })
)

adminUsersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      username: z.string().min(3).max(50),
      fullName: z.string().max(120).optional().nullable(),
      role: z.enum(['admin', 'cliente']).optional(),
      password: z.string().min(8).optional(),
    })

    const data = schema.parse(req.body)
    const passwordPlain = data.password || generatePassword(12)
    const passwordHash = await hashPassword(passwordPlain)

    const pool = getPool()

    const [result] = await pool.execute(
      `INSERT INTO users (email, username, password_hash, full_name, role)
       VALUES (:email, :username, :passwordHash, :fullName, :role)`,
      {
        email: data.email,
        username: data.username,
        passwordHash,
        fullName: data.fullName || null,
        role: data.role || 'cliente',
      }
    )

    res.status(201).json({
      id: result.insertId,
      credentials: {
        email: data.email,
        username: data.username,
        password: passwordPlain,
      },
    })
  })
)

adminUsersRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id)
    const schema = z.object({
      email: z.string().email().optional(),
      username: z.string().min(3).max(50).optional(),
      fullName: z.string().max(120).optional().nullable(),
      role: z.enum(['admin', 'cliente']).optional(),
      password: z.string().min(8).optional(),
    })

    const data = schema.parse(req.body)
    const pool = getPool()

    let passwordHash
    if (data.password) {
      passwordHash = await hashPassword(data.password)
    }

    const fields = []
    const params = { id }

    if (data.email) {
      fields.push('email = :email')
      params.email = data.email
    }
    if (data.username) {
      fields.push('username = :username')
      params.username = data.username
    }
    if (data.fullName !== undefined) {
      fields.push('full_name = :fullName')
      params.fullName = data.fullName
    }
    if (data.role) {
      fields.push('role = :role')
      params.role = data.role
    }
    if (passwordHash) {
      fields.push('password_hash = :passwordHash')
      params.passwordHash = passwordHash
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' })
    }

    await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = :id`, params)

    res.json({ ok: true })
  })
)

adminUsersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id)
    const pool = getPool()
    await pool.execute('DELETE FROM users WHERE id = :id', { id })
    res.json({ ok: true })
  })
)

module.exports = { adminUsersRouter }
