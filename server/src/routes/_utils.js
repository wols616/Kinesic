function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

const SV_TZ_OFFSET = process.env.APP_TZ_OFFSET || '-06:00'

function offsetToMinutes(offset) {
  const m = String(offset).match(/^([+-])(\d{2}):(\d{2})$/)
  if (!m) return -360
  const sign = m[1] === '-' ? -1 : 1
  const hours = Number(m[2])
  const minutes = Number(m[3])
  return sign * (hours * 60 + minutes)
}

const SV_OFFSET_MINUTES = offsetToMinutes(SV_TZ_OFFSET)

function toSvIso(value) {
  if (!value) return value

  if (value instanceof Date) {
    // Convert to a string with explicit SV offset; Date.toISOString() is UTC.
    // Keep it stable by converting to UTC and then adjusting via offset minutes.
    const ms = value.getTime() + SV_OFFSET_MINUTES * 60 * 1000
    const iso = new Date(ms).toISOString().replace('Z', '')
    return `${iso}${SV_TZ_OFFSET}`
  }

  if (typeof value === 'string') {
    // Already ISO with timezone
    if (/T.*(Z|[+-]\d{2}:\d{2})$/.test(value)) return value

    // MySQL date/time string: "YYYY-MM-DD HH:MM:SS" (or with fractions)
    const m = value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.\d+)?$/)
    if (m) return `${m[1]}T${m[2]}${SV_TZ_OFFSET}`

    // MySQL DATE string: "YYYY-MM-DD"
    const d = value.match(/^(\d{4}-\d{2}-\d{2})$/)
    if (d) return `${d[1]}T00:00:00${SV_TZ_OFFSET}`
  }

  return value
}

module.exports = { asyncHandler, toSvIso }
