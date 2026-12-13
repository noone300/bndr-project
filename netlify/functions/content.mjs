import { getStore } from '@netlify/blobs'
import { isAdmin, json, STORE } from '../lib/auth.mjs'

const MAX_BYTES = 200_000

function valid(c) {
  return c && typeof c === 'object' && c.site && typeof c.site === 'object' &&
    Array.isArray(c.projects) && c.projects.length <= 100 &&
    c.projects.every((p) => p && typeof p.id === 'string' && typeof p.name === 'string')
}

export default async (req) => {
  const store = getStore(STORE)

  if (req.method === 'GET') {
    const data = await store.get('content', { type: 'json' })
    if (!data) return json({ error: 'not set' }, 404)
    return json(data, 200, { 'cache-control': 'no-store' })
  }

  if (req.method === 'PUT') {
    if (!isAdmin(req)) return json({ error: 'Forkert adgangskode' }, 401)
    const text = await req.text()
    if (text.length > MAX_BYTES) return json({ error: 'For stort indhold' }, 413)
    let data
    try { data = JSON.parse(text) } catch { return json({ error: 'Ugyldig JSON' }, 400) }
    if (!valid(data)) return json({ error: 'Indholdet har ikke det rigtige format' }, 400)
    data.updatedAt = new Date().toISOString()
    await store.setJSON('content', data)
    return json({ ok: true, updatedAt: data.updatedAt })
  }

  return json({ error: 'Metode ikke tilladt' }, 405, { allow: 'GET, PUT' })
}

export const config = { path: '/api/content' }
