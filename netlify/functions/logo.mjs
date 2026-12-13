import { getStore } from '@netlify/blobs'
import { randomUUID } from 'node:crypto'
import { isAdmin, json, STORE } from '../lib/auth.mjs'

const TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/gif': 'gif' }
const MAX = 2 * 1024 * 1024

export default async (req, context) => {
  const store = getStore(STORE)
  const key = context.params?.key

  if (req.method === 'GET' && key) {
    if (!/^[a-f0-9-]{36}\.(png|jpg|webp|svg|gif)$/.test(key)) return new Response('Not found', { status: 404 })
    const entry = await store.getWithMetadata(`logos/${key}`, { type: 'arrayBuffer' })
    if (entry === null) return new Response('Not found', { status: 404 })
    return new Response(entry.data, {
      headers: {
        'content-type': entry.metadata?.contentType || 'application/octet-stream',
        'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff',
        // SVG-filer må ikke køre scripts
        'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
      },
    })
  }

  if (req.method === 'POST' && !key) {
    if (!isAdmin(req)) return json({ error: 'Forkert adgangskode' }, 401)
    const type = (req.headers.get('content-type') || '').split(';')[0].trim()
    const ext = TYPES[type]
    if (!ext) return json({ error: 'Brug PNG, JPG, WEBP, SVG eller GIF' }, 415)
    const buf = await req.arrayBuffer()
    if (buf.byteLength === 0) return json({ error: 'Tom fil' }, 400)
    if (buf.byteLength > MAX) return json({ error: 'Billedet må højst være 2 MB' }, 413)
    const name = `${randomUUID()}.${ext}`
    await store.set(`logos/${name}`, buf, { metadata: { contentType: type } })
    return json({ url: `/api/logo/${name}` })
  }

  return json({ error: 'Metode ikke tilladt' }, 405)
}

export const config = { path: ['/api/logo', '/api/logo/:key'] }
