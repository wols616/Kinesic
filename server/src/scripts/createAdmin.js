require('dotenv').config()

const { z } = require('zod')
const { getPool } = require('../db')
const { hashPassword } = require('../auth/passwords')

async function main() {
  const schema = z.object({
    email: z.string().email(),
    username: z.string().min(3).max(50),
    password: z.string().min(8),
    fullName: z.string().max(120).optional(),
  })

  const args = process.argv.slice(2)
  const getArg = (name) => {
    const idx = args.indexOf(`--${name}`)
    if (idx === -1) return null
    return args[idx + 1] || null
  }

  const data = schema.parse({
    email: getArg('email'),
    username: getArg('username'),
    password: getArg('password'),
    fullName: getArg('fullName') || undefined,
  })

  const pool = getPool()

  const [admins] = await pool.execute(
    `SELECT COUNT(*) AS c FROM users WHERE role = 'admin'`
  )

  if ((admins[0]?.c || 0) > 0) {
    console.error('Ya existe al menos un admin; abortando.')
    process.exit(1)
  }

  const passwordHash = await hashPassword(data.password)

  await pool.execute(
    `INSERT INTO users (email, username, password_hash, full_name, role)
     VALUES (:email, :username, :passwordHash, :fullName, 'admin')`,
    {
      email: data.email,
      username: data.username,
      passwordHash,
      fullName: data.fullName || null,
    }
  )

  console.log('Admin creado:', data.email)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
