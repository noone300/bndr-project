import { isAdmin, json } from '../lib/auth.mjs'

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Metode ikke tilladt' }, 405)
  // Lille forsinkelse gør det langsommere at gætte adgangskoden
  await new Promise((r) => setTimeout(r, 600))
  return isAdmin(req) ? json({ ok: true }) : json({ error: 'Forkert adgangskode' }, 401)
}

export const config = { path: '/api/login' }
