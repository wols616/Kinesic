const { verifyAccessToken } = require('./jwt')

function getBearerToken(req) {
  const header = req.headers.authorization || ''
  const [type, token] = header.split(' ')
  if (type !== 'Bearer' || !token) return null
  return token
}

function requireAuth(req, res, next) {
  try {
    const token = getBearerToken(req)
    if (!token) return res.status(401).json({ error: 'Unauthorized' })

    const payload = verifyAccessToken(token)
    req.auth = {
      userId: Number(payload.sub),
      role: payload.role,
      email: payload.email,
      username: payload.username,
    }
    return next()
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth) return res.status(401).json({ error: 'Unauthorized' })
    if (!roles.includes(req.auth.role)) return res.status(403).json({ error: 'Forbidden' })
    return next()
  }
}

module.exports = { requireAuth, requireRole }
