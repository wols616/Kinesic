const mysql = require('mysql2/promise')

let pool

const SV_TZ_OFFSET = process.env.APP_TZ_OFFSET || '-06:00'

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 10,
      namedPlaceholders: true,
      dateStrings: true,
      timezone: SV_TZ_OFFSET,
    })

    // Ensure TIMESTAMP conversions and NOW()/CURRENT_TIMESTAMP reflect El Salvador time (UTC-6)
    pool.on('connection', (conn) => {
      try {
        conn.query(`SET time_zone = '${SV_TZ_OFFSET}'`)
      } catch (_) {
        // ignore
      }
    })
  }
  return pool
}

async function withTransaction(fn) {
  const conn = await getPool().getConnection()
  try {
    await conn.beginTransaction()
    const result = await fn(conn)
    await conn.commit()
    return result
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
}

module.exports = { getPool, withTransaction }
