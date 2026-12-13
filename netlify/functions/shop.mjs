// Salgsside for filmsamlingen.
// NAS'en (filmappen) sender listen over film til salg hertil og henter ordrer herfra.
// Kunderne ser listen, bestiller og følger deres ordre på /salg/.
import { getStore } from '@netlify/blobs'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { json } from '../lib/auth.mjs'

const SHOP = { name: 'bndr-shop', region: 'eu-central-1', consistency: 'strong' }
// Nøglen mellem NAS og hjemmeside: sæt SHOP_TOKEN_SHA256 (SHA-256-aftryk, hex) i Netlify.
// Selve nøglen ligger kun på NAS'en (data/shop.json). Nøglen kan senere skiftes fra appen.
const TOKEN_SHA256 = process.env.SHOP_TOKEN_SHA256 || ''
const UNPAID_HOURS = 72          // ubetalte ordrer frigives efter 3 døgn
const PICKUP_HOURS = 24 * 7      // afhentning, som du har gjort klar: reservationen holder en uge
const PICKUP_NEW_HOURS = 48      // afhentning, du ikke har bekræftet: frigives efter 2 døgn
const KEEP_DAYS = 183            // ordrer og tilbud slettes ca. 6 måneder efter sidste ændring (GDPR)
const LIMITS = { orderPerIp: 3, offerPerIp: 10, openPerEmail: 2 }   // mod falske ordrer
const MAX_ITEMS = 25

const sha = (s) => createHash('sha256').update(String(s ?? '')).digest()
async function isNas(req, store) {
  const env = process.env.SHOP_TOKEN
  const auth = await store.get('auth', { type: 'json' })   // nøglen kan skiftes fra NAS'en
  const expected = env ? sha(env) : Buffer.from(auth?.hash || TOKEN_SHA256, 'hex')
  return expected.length === 32 && timingSafeEqual(sha(req.headers.get('x-shop-token') || ''), expected)
}
// IP-adresser gemmes aldrig – kun et kort aftryk, der skifter hver dag
const ipTag = (req, ctx) => createHash('sha256')
  .update((ctx?.ip || req.headers.get('x-nf-client-connection-ip') || '') + new Date().toISOString().slice(0, 10) + TOKEN_SHA256)
  .digest('hex').slice(0, 16)
async function rateCheck(store, kind, tag, max) {
  const day = Date.now() - 864e5
  const log = ((await store.get('ratelog', { type: 'json' })) || []).filter((x) => new Date(x.at).getTime() > day)
  if (log.filter((x) => x.kind === kind && x.tag === tag).length >= max) return false
  log.push({ at: now(), kind, tag })
  await store.setJSON('ratelog', log.slice(-2000))
  return true
}
// Sletter gamle ordrer og tilbud (kaldes, når NAS'en henter ordrer)
async function purge(store) {
  const limit = Date.now() - KEEP_DAYS * 864e5
  for (const prefix of ['order/', 'offer/']) {
    const { blobs } = await store.list({ prefix })
    for (const b of blobs) {
      const o = await store.get(b.key, { type: 'json' })
      if (o && new Date(o.updated || o.created).getTime() < limit) await store.delete(b.key)
    }
  }
}
const clean = (v, n = 200) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n)
const now = () => new Date().toISOString()

const STATUS_TEXT = {
  ny: 'Ordren er modtaget – afventer betaling',
  ny_pickup: 'Ordren er modtaget – filmene er reserveret til dig',
  meldt: 'Du har meldt betaling – vi tjekker den',
  betalt: 'Betalingen er modtaget – ordren pakkes',
  afsendt: 'Pakken er sendt',
  klar: 'Klar til afhentning – betaling sker ved afhentningen',
  leveret: 'Leveret – god fornøjelse!',
  leveret_pickup: 'Afhentet og betalt – god fornøjelse!',
  annulleret: 'Ordren er annulleret',
}

function shippingOptions(settings, films) {
  const kg = (settings.pack_kg || 0.15) + films.reduce((a, f) => a + (Number(f.weight) || 0.15), 0)
  const tier = (list) => {
    const t = (list || []).find(([max]) => kg <= max)
    return t ? t[1] : null
  }
  const opts = []
  if (settings.pickup !== false && settings.pickup_text !== '') {
    opts.push({ id: 'pickup', label: settings.pickup_text || 'Afhentning efter aftale', price: 0 })
  }
  const shop = tier(settings.shipping?.shop)
  if (shop != null) opts.push({ id: 'shop', label: 'DAO – levering til pakkeshop', price: shop })
  const home = tier(settings.shipping?.home)
  if (home != null) opts.push({ id: 'home', label: 'DAO – levering til døren', price: home })
  return { kg: Math.round(kg * 100) / 100, options: opts }
}

// Frigiv reservationer fra ubetalte ordrer, der er for gamle
async function expire(store, reserved) {
  let changed = false
  for (const [id, r] of Object.entries(reserved)) {
    const age = Date.now() - new Date(r.at).getTime()
    if (age < PICKUP_NEW_HOURS * 3600e3) continue
    const o = await store.get('order/' + r.order, { type: 'json' })
    const pickup = o && o.shipping?.id === 'pickup'
    if (!pickup && age < UNPAID_HOURS * 3600e3) continue
    if (pickup && o.status === 'klar' && age < PICKUP_HOURS * 3600e3) continue
    if (o && (o.status === 'ny' || (pickup && o.status === 'klar'))) {
      const text = !pickup ? 'Annulleret automatisk – betalingen nåede ikke frem inden for 3 døgn'
        : o.status === 'ny' ? 'Annulleret automatisk – afhentningen blev ikke bekræftet inden for 2 døgn'
          : 'Annulleret automatisk – filmene blev ikke hentet inden for en uge'
      o.status = 'annulleret'
      o.events.push({ at: now(), status: 'annulleret', text })
      o.updated = now()
      await store.setJSON('order/' + o.no, o)
    }
    if (!o || o.status === 'annulleret') { delete reserved[id]; changed = true }
  }
  if (changed) await store.setJSON('reserved', reserved)
  return reserved
}

const statusText = (o, st = o.status) => (o.shipping?.id === 'pickup' && STATUS_TEXT[st + '_pickup']) || STATUS_TEXT[st] || st

function publicOrder(o, settings) {
  const pickup = o.shipping?.id === 'pickup'
  return {
    no: o.no, created: o.created, status: o.status, status_text: statusText(o),
    items: o.items, shipping: o.shipping, total: o.total, customer: o.customer, events: o.events,
    tracking: o.tracking || null, paid_reported: !!o.paid_reported,
    pay: !pickup && ['ny', 'meldt'].includes(o.status) ? { mobilepay: settings.mobilepay || '', text: 'Ordre ' + o.no, amount: o.total } : null,
    pickup: pickup && !['annulleret', 'leveret'].includes(o.status)
      ? { address: settings.pickup_address || '', info: settings.pickup_info || '', amount: o.total, mobilepay: settings.mobilepay || '' } : null,
    contact: settings.contact || '',
  }
}

async function notify(settings, title, message) {
  if (!settings.ntfy_topic) return
  try {   // samme ntfy-emne som filmappen bruger
    await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic: settings.ntfy_topic, title, message, tags: ['shopping_cart'] }) })
  } catch { /* ikke vigtigt */ }
}

export default async (req, context) => {
  const store = getStore(SHOP)
  const url = new URL(req.url)
  const route = url.pathname.replace(/^\/api\/shop\/?/, '').replace(/\/$/, '')
  const data = (await store.get('films', { type: 'json' })) || { films: [], settings: {} }
  const settings = data.settings || {}

  // ---------- offentligt ----------
  if (route === 'films' && req.method === 'GET') {
    const reserved = await expire(store, (await store.get('reserved', { type: 'json' })) || {})
    return json({
      updated: data.updated || null,
      heading: settings.heading || 'Film til salg',
      intro: settings.intro || '',
      contact: settings.contact || '',
      open: settings.open !== false,
      films: data.films.map(({ weight, ...f }) => ({ ...f, reserved: !!reserved[f.id] })),
      wishlist: settings.show_wishlist === false ? [] : (data.wishlist || []),
    }, 200, { 'cache-control': 'no-store' })
  }

  if (route === 'offer' && req.method === 'POST') {   // kunde tilbyder en film fra ønskelisten
    let body; try { body = await req.json() } catch { return json({ error: 'Ugyldig forespørgsel' }, 400) }
    if (body.website) return json({ error: 'Afvist' }, 400)
    const wish = (data.wishlist || []).find((w) => String(w.id) === String(body.wish_id))
    if (!wish) return json({ error: 'Filmen står ikke længere på ønskelisten' }, 409)
    const c = body.customer || {}
    const customer = { name: clean(c.name, 80), email: clean(c.email, 120).toLowerCase(), phone: clean(c.phone, 30) }
    if (!customer.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customer.email)) return json({ error: 'Skriv navn og en gyldig e-mail' }, 400)
    const price = Math.round(Number(String(body.price || '').replace(',', '.')))
    if (!(price > 0 && price < 100000)) return json({ error: 'Skriv den pris, du vil have' }, 400)
    if (!(await rateCheck(store, 'offer', ipTag(req, context), LIMITS.offerPerIp))) {
      return json({ error: 'Du har sendt mange tilbud i dag – prøv igen i morgen, eller skriv til mig.' }, 429)
    }
    const id = randomBytes(6).toString('hex')
    const offer = {
      id, created: now(), updated: now(), status: 'ny', wish: { id: wish.id, title: wish.title, year: wish.year, format: wish.format },
      price, condition: clean(body.condition, 40), edition: clean(body.edition, 120), note: clean(body.note, 500), customer,
    }
    await store.setJSON('offer/' + id, offer)
    await notify(settings, `Nyt tilbud: ${wish.title}`, `${price} kr${offer.condition ? ' · ' + offer.condition : ''} – se filmappen`)
    return json({ ok: true })
  }

  if (route === 'shipping' && req.method === 'POST') {
    let body; try { body = await req.json() } catch { return json({ error: 'Ugyldig forespørgsel' }, 400) }
    const ids = (body.items || []).map(String)
    const films = data.films.filter((f) => ids.includes(String(f.id)))
    return json(shippingOptions(settings, films))
  }

  if (route === 'order' && req.method === 'POST') {
    if (settings.open === false) return json({ error: 'Butikken er lukket lige nu' }, 403)
    let body; try { body = await req.json() } catch { return json({ error: 'Ugyldig forespørgsel' }, 400) }
    if (body.website) return json({ error: 'Afvist' }, 400)   // felt kun robotter udfylder
    const ids = [...new Set((body.items || []).map(String))].slice(0, MAX_ITEMS)
    const films = data.films.filter((f) => ids.includes(String(f.id)))
    if (!films.length || films.length !== ids.length) {
      return json({ error: 'En eller flere film er ikke længere til salg. Opdatér siden og prøv igen.' }, 409)
    }
    const c = body.customer || {}
    const customer = {
      name: clean(c.name, 80), email: clean(c.email, 120).toLowerCase(), phone: clean(c.phone, 30),
      address: clean(c.address, 120), zip: clean(c.zip, 10), city: clean(c.city, 60),
    }
    if (!customer.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customer.email)) {
      return json({ error: 'Skriv navn og en gyldig e-mail' }, 400)
    }
    const ship = shippingOptions(settings, films).options.find((o) => o.id === body.shipping)
    if (!ship) return json({ error: 'Vælg en leveringsmåde' }, 400)
    if (ship.id !== 'pickup' && (!customer.address || !/^\d{4}$/.test(customer.zip) || !customer.city)) {
      return json({ error: 'Skriv adresse, postnummer og by' }, 400)
    }
    // beskyttelse mod falske ordrer: højst 2 åbne ordrer pr. mail og 3 ordrer pr. netværk i døgnet
    {
      const { blobs } = await store.list({ prefix: 'order/' })
      let open = 0
      for (const b of blobs) {
        const x = await store.get(b.key, { type: 'json' })
        if (x && x.customer?.email === customer.email && ['ny', 'meldt', 'klar'].includes(x.status)) open++
      }
      if (open >= LIMITS.openPerEmail) {
        return json({ error: 'Du har allerede åbne ordrer. Gør dem færdige først, eller skriv til mig, så samler vi dem.' }, 429)
      }
    }
    if (!(await rateCheck(store, 'order', ipTag(req, context), LIMITS.orderPerIp))) {
      return json({ error: 'Der er bestilt mange gange herfra i dag – skriv til mig, hvis du vil bestille mere.' }, 429)
    }
    const reserved = await expire(store, (await store.get('reserved', { type: 'json' })) || {})
    const taken = films.filter((f) => reserved[f.id])
    if (taken.length) {
      return json({ error: `Desværre – ${taken.map((f) => f.title).join(', ')} er lige blevet reserveret af en anden.` }, 409)
    }
    let no
    for (let i = 0; i < 20; i++) {
      no = String(1000 + Math.floor(Math.random() * 9000))
      if (!(await store.get('order/' + no))) break
    }
    const sub = films.reduce((a, f) => a + Number(f.price || 0), 0)
    const order = {
      no, key: randomBytes(12).toString('hex'), created: now(), updated: now(), status: 'ny',
      items: films.map((f) => ({ id: f.id, title: f.title, year: f.year, format: f.format, price: Number(f.price || 0), cover: f.cover && !f.cover.startsWith('data:') ? f.cover : null })),
      shipping: { id: ship.id, label: ship.label, price: ship.price },
      subtotal: sub, total: sub + ship.price, customer, note: clean(body.note, 500),
      events: [{ at: now(), status: 'ny', text: ship.id === 'pickup' ? STATUS_TEXT.ny_pickup : STATUS_TEXT.ny }],
    }
    await store.setJSON('order/' + no, order)
    for (const f of films) reserved[f.id] = { order: no, at: order.created }
    await store.setJSON('reserved', reserved)
    await notify(settings, `Ny ordre ${no} – ${order.total} kr`,
      `${films.length} film · ${ship.id === 'pickup' ? 'afhentning' : 'DAO'} – se filmappen`)
    return json({ no, key: order.key })
  }

  if (route === 'status' && (req.method === 'GET' || req.method === 'POST')) {
    const no = clean(url.searchParams.get('no'), 10)
    const key = clean(url.searchParams.get('k'), 40)
    const o = no && (await store.get('order/' + no, { type: 'json' }))
    if (!o || !key || o.key !== key) return json({ error: 'Ordren blev ikke fundet' }, 404)
    if (req.method === 'POST') {   // kunden trykker "Jeg har betalt"
      if (o.status === 'ny' && o.shipping?.id !== 'pickup') {
        o.status = 'meldt'; o.paid_reported = true; o.updated = now()
        o.events.push({ at: now(), status: 'meldt', text: STATUS_TEXT.meldt })
        await store.setJSON('order/' + no, o)
        await notify(settings, `Ordre ${no} er meldt betalt`, `${o.total} kr på MobilePay – tjek og bekræft i filmappen`)
      }
    }
    return json(publicOrder(o, settings), 200, { 'cache-control': 'no-store' })
  }

  // ---------- kun for NAS'en ----------
  if (!(await isNas(req, store))) {
    await new Promise((r) => setTimeout(r, 500))   // gør gætteri langsomt
    return json({ error: 'Ikke adgang' }, 401)
  }

  if (route === 'rotate' && req.method === 'POST') {   // skift NAS-nøglen
    let body; try { body = await req.json() } catch { return json({ error: 'Ugyldig JSON' }, 400) }
    if (!/^[0-9a-f]{64}$/.test(body.hash || '')) return json({ error: 'Ugyldigt aftryk' }, 400)
    await store.setJSON('auth', { hash: body.hash, at: now() })
    return json({ ok: true })
  }

  if (route === 'sync' && req.method === 'PUT') {
    let body; try { body = await req.json() } catch { return json({ error: 'Ugyldig JSON' }, 400) }
    if (!Array.isArray(body.films)) return json({ error: 'films mangler' }, 400)
    await store.setJSON('films', { updated: now(), films: body.films, settings: body.settings || {},
      wishlist: Array.isArray(body.wishlist) ? body.wishlist.slice(0, 500) : [] })
    // reservationer på film, der ikke længere er til salg (fx solgt), ryddes op
    const reserved = (await store.get('reserved', { type: 'json' })) || {}
    const ids = new Set(body.films.map((f) => String(f.id)))
    let changed = false
    for (const id of Object.keys(reserved)) if (!ids.has(String(id))) { delete reserved[id]; changed = true }
    if (changed) await store.setJSON('reserved', reserved)
    return json({ ok: true, count: body.films.length })
  }

  if (route === 'orders' && req.method === 'GET') {
    if (Math.random() < 0.1) await purge(store)   // af og til: slet ordrer/tilbud ældre end 6 måneder
    const { blobs } = await store.list({ prefix: 'order/' })
    const since = url.searchParams.get('since') || ''
    const out = []
    for (const b of blobs) {
      const o = await store.get(b.key, { type: 'json' })
      if (o && (!since || (o.updated || o.created) > since)) out.push(o)
    }
    out.sort((a, b) => (a.created < b.created ? 1 : -1))
    return json({ orders: out, now: now() })
  }

  if (route === 'offers' && req.method === 'GET') {
    const { blobs } = await store.list({ prefix: 'offer/' })
    const out = []
    for (const b of blobs) { const o = await store.get(b.key, { type: 'json' }); if (o) out.push(o) }
    out.sort((a, b) => (a.created < b.created ? 1 : -1))
    return json({ offers: out })
  }

  if (route === 'offer-update' && req.method === 'POST') {
    let body; try { body = await req.json() } catch { return json({ error: 'Ugyldig JSON' }, 400) }
    const key = 'offer/' + clean(body.id, 20)
    const o = await store.get(key, { type: 'json' })
    if (!o) return json({ error: 'Tilbuddet findes ikke' }, 404)
    if (body.delete) { await store.delete(key); return json({ ok: true }) }
    if (!['ja', 'nej', 'ny'].includes(body.status)) return json({ error: 'Ukendt status' }, 400)
    o.status = body.status; o.updated = now()
    await store.setJSON(key, o)
    return json({ ok: true, offer: o })
  }

  if (route === 'update' && req.method === 'POST') {
    let body; try { body = await req.json() } catch { return json({ error: 'Ugyldig JSON' }, 400) }
    const o = await store.get('order/' + clean(body.no, 10), { type: 'json' })
    if (!o) return json({ error: 'Ordren findes ikke' }, 404)
    if (body.status && !STATUS_TEXT[body.status]) return json({ error: 'Ukendt status' }, 400)
    if (body.tracking !== undefined) o.tracking = clean(body.tracking, 40) || null
    if (body.status && body.status !== o.status) {
      o.status = body.status
      o.events.push({ at: now(), status: body.status, text: clean(body.text, 300) || statusText(o, body.status) })
    }
    o.updated = now()
    await store.setJSON('order/' + o.no, o)
    if (o.status === 'annulleret') {   // filmene bliver ledige igen
      const reserved = (await store.get('reserved', { type: 'json' })) || {}
      let changed = false
      for (const it of o.items) if (reserved[it.id]?.order === o.no) { delete reserved[it.id]; changed = true }
      if (changed) await store.setJSON('reserved', reserved)
    }
    return json({ ok: true, order: o })
  }

  if (route === 'delete' && req.method === 'POST') {   // fx testordrer
    let body; try { body = await req.json() } catch { return json({ error: 'Ugyldig JSON' }, 400) }
    const no = clean(body.no, 10)
    const reserved = (await store.get('reserved', { type: 'json' })) || {}
    for (const [id, r] of Object.entries(reserved)) if (r.order === no) delete reserved[id]
    await store.setJSON('reserved', reserved)
    await store.delete('order/' + no)
    return json({ ok: true })
  }

  return json({ error: 'Ikke fundet' }, 404)
}

export const config = { path: ['/api/shop/*'] }
