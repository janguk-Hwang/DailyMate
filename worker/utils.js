// Cloudflare Workers & D1 유틸리티 (Web Crypto 기반 JWT, 비밀번호 해싱, 자동 스키마 초기화)

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
}

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders,
      ...extraHeaders,
    },
  })
}

export function getJwtSecret(env) {
  return (env && env.JWT_SECRET) || 'todo_calendar_jwt_secret_key_2026'
}

// ---------------- Base64URL Helpers ----------------
function toBase64Url(bytes) {
  let binary = ''
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  for (let i = 0; i < arr.length; i++) {
    binary += String.fromCharCode(arr[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

// ---------------- Web Crypto JWT (HS256) ----------------
export async function signJwt(payload, secret, expiresInSeconds = 30 * 24 * 60 * 60) {
  const header = { alg: 'HS256', typ: 'JWT' }
  const now = Math.floor(Date.now() / 1000)
  const body = { ...payload, iat: now, exp: now + expiresInSeconds }

  const encoder = new TextEncoder()
  const encodedHeader = toBase64Url(encoder.encode(JSON.stringify(header)))
  const encodedPayload = toBase64Url(encoder.encode(JSON.stringify(body)))
  const data = `${encodedHeader}.${encodedPayload}`

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data))
  return `${data}.${toBase64Url(sig)}`
}

export async function verifyJwt(token, secret) {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const [encodedHeader, encodedPayload, encodedSig] = parts

    const encoder = new TextEncoder()
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    )

    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(encodedSig),
      encoder.encode(`${encodedHeader}.${encodedPayload}`)
    )
    if (!valid) return null

    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(encodedPayload)))
    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

// ---------------- Web Crypto Password Hashing (PBKDF2) ----------------
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const encoder = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  )
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  )
  return `pbkdf2:${toBase64Url(salt)}:${toBase64Url(derived)}`
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash) return false
  if (storedHash.startsWith('pbkdf2:')) {
    const parts = storedHash.split(':')
    if (parts.length !== 3) return false
    const salt = fromBase64Url(parts[1])
    const expected = parts[2]
    const encoder = new TextEncoder()
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    )
    const derived = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial,
      256
    )
    return toBase64Url(derived) === expected
  }
  return false
}

// ---------------- Auth Middleware Helper ----------------
export async function getAuthUser(request, env) {
  const authHeader = request.headers.get('Authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null
  }
  const token = authHeader.slice(7).trim()
  if (!token) return null
  return verifyJwt(token, getJwtSecret(env))
}

// ---------------- D1 Schema Auto-Initializer ----------------
let schemaReady = false

export async function ensureSchema(db) {
  if (schemaReady || !db) return
  const statements = [
    db.prepare(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NULL,
      password_hash TEXT NULL,
      phone_number TEXT NULL,
      phone_verified INTEGER DEFAULT 0,
      provider TEXT NOT NULL DEFAULT 'local',
      provider_id TEXT NULL,
      name TEXT NOT NULL,
      avatar TEXT DEFAULT '🧑‍💻',
      email TEXT NULL,
      email_verified INTEGER DEFAULT 0,
      settings TEXT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(provider, provider_id)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS email_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      code TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      verified INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS phone_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone_number TEXT NOT NULL,
      code TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      verified INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NULL,
      title TEXT NOT NULL,
      description TEXT NULL,
      date TEXT NOT NULL,
      completed INTEGER DEFAULT 0,
      priority TEXT DEFAULT 'medium',
      order_index INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS feedbacks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NULL,
      category TEXT DEFAULT 'feature',
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      contact TEXT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_schedules_user_date ON schedules(user_id, date)`),
  ]

  await db.batch(statements)
  schemaReady = true
}
