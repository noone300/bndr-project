(function () {
  const $ = (s, el = document) => el.querySelector(s)
  let pw = ''
  let content = null
  let dirty = false

  try { pw = sessionStorage.getItem('bndr-pw') || '' } catch (e) {}

  const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj)
  function setPath(obj, path, val) {
    const keys = path.split('.')
    let o = obj
    keys.slice(0, -1).forEach((k) => { if (typeof o[k] !== 'object' || o[k] === null) o[k] = {}; o = o[k] })
    o[keys[keys.length - 1]] = val
  }

  function showMsg(text, type = 'ok') {
    const m = $('#msg')
    m.textContent = text; m.className = `msg ${type}`; m.hidden = false
    clearTimeout(showMsg.t)
    if (type === 'ok') showMsg.t = setTimeout(() => { m.hidden = true }, 5000)
  }
  function markDirty() {
    dirty = true
    $('#status').textContent = 'Ikke gemte ændringer'
    $('#status').style.color = 'var(--accent)'
  }
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = '' } })

  async function login(password) {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'x-admin-password': password } })
    return r.ok
  }

  async function loadContent() {
    for (const url of ['/api/content', '/content.default.json']) {
      try {
        const r = await fetch(url, { cache: 'no-store' })
        if (r.ok) return await r.json()
      } catch (e) {}
    }
    throw new Error('Kunne ikke hente indholdet')
  }

  async function start() {
    $('#login').hidden = true
    $('#editor').hidden = false
    $('#logout').hidden = false
    content = await loadContent()
    content.site = content.site || {}
    content.projects = content.projects || []
    document.querySelectorAll('[data-site]').forEach((el) => {
      el.value = getPath(content.site, el.dataset.site) ?? ''
      el.addEventListener('input', () => { setPath(content.site, el.dataset.site, el.value); markDirty() })
    })
    renderProjects()
  }

  function slug(s) {
    return (s || 'projekt').toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa')
      .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'projekt'
  }

  function renderProjects(openIndex) {
    const host = $('#projects')
    const openIds = new Set([...host.querySelectorAll('details[open]')].map((d) => d.dataset.id))
    host.innerHTML = ''
    content.projects.forEach((p, i) => {
      const node = $('#tpl').content.firstElementChild.cloneNode(true)
      node.dataset.id = p.id
      if (openIds.has(p.id) || i === openIndex) node.open = true

      const summary = () => {
        $('.p-name', node).textContent = p.name || 'Uden navn'
        $('.thumb', node).src = p.logo || ''
        $('.logo-preview', node).src = p.logo || ''
        $('.chips', node).innerHTML = [
          p.featured ? '<span class="chip">Hovedprojekt</span>' : '',
          p.visible === false ? '<span class="chip">Skjult</span>' : '',
        ].join('')
      }
      summary()

      node.querySelectorAll('[data-k]').forEach((el) => {
        const k = el.dataset.k
        const v = getPath(p, k)
        if (el.type === 'checkbox') el.checked = k === 'visible' ? v !== false : !!v
        else el.value = v ?? (el.type === 'color' ? '#555555' : '')
        el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', () => {
          setPath(p, k, el.type === 'checkbox' ? el.checked : el.value)
          summary(); markDirty()
        })
      })

      renderSocials(p, $('.socials-edit', node))

      $('input[type=file]', node).addEventListener('change', async (e) => {
        const file = e.target.files[0]
        e.target.value = ''
        if (!file) return
        if (file.size > 2 * 1024 * 1024) return showMsg('Billedet må højst være 2 MB.', 'err')
        showMsg('Uploader logo…', 'ok')
        try {
          const r = await fetch('/api/logo', { method: 'POST', headers: { 'x-admin-password': pw, 'content-type': file.type }, body: file })
          const d = await r.json()
          if (!r.ok) throw new Error(d.error || 'Upload fejlede')
          p.logo = d.url; summary(); markDirty()
          showMsg('Logoet er uploadet. Husk at trykke “Gem og udgiv”.')
        } catch (err) { showMsg(err.message, 'err') }
      })

      node.addEventListener('click', (e) => {
        const act = e.target.closest('[data-act]')?.dataset.act
        if (!act) return
        if (act === 'nologo') { p.logo = ''; summary(); markDirty() }
        if (act === 'addsocial') {
          p.socials = Array.isArray(p.socials) ? p.socials : []
          p.socials.push({ type: 'youtube', url: '', label: '' })
          markDirty()
          renderSocials(p, $('.socials-edit', node))
          const inputs = node.querySelectorAll('.social-row input[type=url]')
          inputs[inputs.length - 1]?.focus()
        }
        if (act === 'up' && i > 0) { [content.projects[i - 1], content.projects[i]] = [content.projects[i], content.projects[i - 1]]; markDirty(); renderProjects() }
        if (act === 'down' && i < content.projects.length - 1) { [content.projects[i + 1], content.projects[i]] = [content.projects[i], content.projects[i + 1]]; markDirty(); renderProjects() }
        if (act === 'delete') {
          const btn = e.target.closest('button')
          if (btn.dataset.confirm) { content.projects.splice(i, 1); markDirty(); renderProjects() }
          else { btn.dataset.confirm = '1'; btn.textContent = 'Tryk igen for at slette'; setTimeout(() => { delete btn.dataset.confirm; btn.textContent = 'Slet projekt' }, 4000) }
        }
      })
      host.appendChild(node)
    })
  }

  const SOCIAL_TYPES = [
    ['youtube', 'YouTube'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['facebook', 'Facebook'],
    ['x', 'X (Twitter)'], ['linkedin', 'LinkedIn'], ['discord', 'Discord'], ['link', 'Andet link'],
  ]
  const PLACEHOLDER = {
    youtube: 'https://youtube.com/@… eller https://youtu.be/…', instagram: 'https://instagram.com/…',
    tiktok: 'https://tiktok.com/@…', facebook: 'https://facebook.com/…', x: 'https://x.com/…',
    linkedin: 'https://linkedin.com/…', discord: 'https://discord.gg/…', link: 'https://…',
  }

  function renderSocials(p, host) {
    const list = Array.isArray(p.socials) ? p.socials : (p.socials = [])
    host.innerHTML = ''
    list.forEach((s, i) => {
      const row = document.createElement('div')
      row.className = 'social-row'
      row.innerHTML = `
        <select aria-label="Type">${SOCIAL_TYPES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
        <input type="url" aria-label="Adresse" />
        <input type="text" class="social-label" aria-label="Tekst på knappen" placeholder="Tekst på knappen" />
        <span class="row">
          <button type="button" class="btn ghost icon" aria-label="Flyt op" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="btn ghost icon danger" aria-label="Fjern link">×</button>
        </span>`
      const [sel, url, label] = row.querySelectorAll('select, input')
      const [up, del] = row.querySelectorAll('button')
      sel.value = SOCIAL_TYPES.some(([v]) => v === s.type) ? s.type : 'link'
      url.value = s.url || ''
      label.value = s.label || ''
      const sync = () => { url.placeholder = PLACEHOLDER[sel.value]; label.hidden = sel.value !== 'link' }
      sync()
      sel.addEventListener('change', () => { s.type = sel.value; sync(); markDirty() })
      url.addEventListener('input', () => { s.url = url.value.trim(); markDirty() })
      label.addEventListener('input', () => { s.label = label.value; markDirty() })
      del.addEventListener('click', () => { list.splice(i, 1); markDirty(); renderSocials(p, host) })
      up.addEventListener('click', () => { if (i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; markDirty(); renderSocials(p, host) } })
      host.appendChild(row)
    })
  }

  $('#add').addEventListener('click', () => {
    let id = slug('nyt-projekt'), n = 2
    while (content.projects.some((p) => p.id === id)) id = `nyt-projekt-${n++}`
    content.projects.push({
      id, name: 'Nyt projekt', logo: '', color: '#3a6ea5', featured: false, visible: true,
      status: { da: '', en: '' }, description: { da: '', en: '' },
      appStore: '', googlePlay: '', website: '', releaseDate: '', releaseNote: { da: '', en: '' },
    })
    markDirty()
    renderProjects(content.projects.length - 1)
    $('#projects').lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })

  $('#save').addEventListener('click', async () => {
    const btn = $('#save')
    for (const p of content.projects) {
      for (const k of ['appStore', 'googlePlay', 'website']) {
        if (p[k] && !/^https?:\/\//i.test(p[k])) p[k] = 'https://' + p[k].trim()
      }
      if (!p.name?.trim()) return showMsg('Alle projekter skal have et navn.', 'err')
      if (Array.isArray(p.socials)) {
        p.socials = p.socials.filter((s) => s.url && s.url.trim())
        p.socials.forEach((s) => { if (!/^https?:\/\//i.test(s.url)) s.url = 'https://' + s.url.trim() })
      }
    }
    btn.disabled = true; btn.textContent = 'Gemmer…'
    try {
      const r = await fetch('/api/content', { method: 'PUT', headers: { 'x-admin-password': pw, 'content-type': 'application/json' }, body: JSON.stringify(content) })
      const d = await r.json().catch(() => ({}))
      if (r.status === 401) { sessionStorage.removeItem('bndr-pw'); throw new Error('Adgangskoden er ikke længere gyldig. Log ind igen.') }
      if (!r.ok) throw new Error(d.error || 'Kunne ikke gemme')
      dirty = false
      renderProjects()
      $('#status').textContent = 'Gemt ' + new Date().toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' })
      $('#status').style.color = ''
      showMsg('Gemt og udgivet. Siden er opdateret.')
    } catch (err) { showMsg(err.message, 'err') }
    btn.disabled = false; btn.textContent = 'Gem og udgiv'
  })

  $('#login').addEventListener('submit', async (e) => {
    e.preventDefault()
    const val = $('#pw').value
    const m = $('#login-msg')
    m.hidden = true
    const btn = $('#login button')
    btn.disabled = true; btn.textContent = 'Tjekker…'
    const ok = await login(val).catch(() => false)
    btn.disabled = false; btn.textContent = 'Log ind'
    if (!ok) { m.textContent = 'Forkert adgangskode.'; m.hidden = false; return }
    pw = val
    try { sessionStorage.setItem('bndr-pw', pw) } catch (e) {}
    start().catch((err) => showMsg(err.message, 'err'))
  })

  $('#logout').addEventListener('click', () => {
    try { sessionStorage.removeItem('bndr-pw') } catch (e) {}
    location.reload()
  })

  if (pw) login(pw).then((ok) => { if (ok) start(); else { pw = ''; try { sessionStorage.removeItem('bndr-pw') } catch (e) {} } })
})()
