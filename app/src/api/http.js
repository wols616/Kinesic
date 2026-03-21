const DEFAULT_BASE = '/api'

export function getApiBase() {
  return (import.meta.env.VITE_API_BASE || DEFAULT_BASE).replace(/\/$/, '')
}

export async function apiFetch(path, { method = 'GET', token, body } = {}) {
  const base = getApiBase()
  const url = path.startsWith('http') ? path : `${base}${path}`

  const headers = {
    'Content-Type': 'application/json',
  }

  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const text = await res.text()
  let json
  try {
    json = text ? JSON.parse(text) : null
  } catch (_) {
    json = text
  }

  if (!res.ok) {
    const message = json?.error || json?.message || `HTTP ${res.status}`
    const err = new Error(message)
    err.status = res.status
    err.payload = json
    throw err
  }

  return json
}
