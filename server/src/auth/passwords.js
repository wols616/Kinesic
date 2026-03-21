const bcrypt = require('bcryptjs')

async function hashPassword(plain) {
  const saltRounds = 10
  return bcrypt.hash(plain, saltRounds)
}

async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash)
}

function generatePassword(length = 12) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@$%'
  let out = ''
  for (let i = 0; i < length; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)]
  }
  return out
}

module.exports = { hashPassword, verifyPassword, generatePassword }
