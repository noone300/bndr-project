import { createHash, timingSafeEqual } from 'node:crypto'

const hash = (s) => createHash('sha256').update(String(s ?? '')).digest()

// Adgangskoden står ikke i koden. Sæt én af disse miljøvariabler i Netlify (kun "Functions"):
//   ADMIN_PASSWORD         – selve adgangskoden, eller
//   ADMIN_PASSWORD_SHA256  – SHA-256-aftrykket af den (hex)
const PASSWORD_SHA256 = process.env.ADMIN_PASSWORD_SHA256 || ''

export function isAdmin(req) {
  const given = hash(req.headers.get('x-admin-password') || '')
  const env = process.env.ADMIN_PASSWORD
  const expected = env ? hash(env) : Buffer.from(PASSWORD_SHA256, 'hex')
  return expected.length === 32 && timingSafeEqual(given, expected)
}

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  })

export const STORE = { name: 'bndr-site', region: 'eu-central-1', consistency: 'strong' }
