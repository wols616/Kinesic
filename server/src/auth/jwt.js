const jwt = require('jsonwebtoken')

function signAccessToken(user) {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    const err = new Error('JWT_SECRET not configured')
    err.status = 500
    err.expose = true
    throw err
  }

  const payload = {
    sub: String(user.id),
    role: user.role,
    email: user.email,
    username: user.username,
  }

  return jwt.sign(payload, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '12h',
  })
}

function verifyAccessToken(token) {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    const err = new Error('JWT_SECRET not configured')
    err.status = 500
    err.expose = true
    throw err
  }

  return jwt.verify(token, secret)
}

module.exports = { signAccessToken, verifyAccessToken }
