(function () {
  const UI = {
    da: {
      eyebrow: 'Apps · Spil · Idéer',
      featured: 'Hovedprojekter',
      other: 'Andre projekter',
      appStoreTop: 'Hent i', appStore: 'App Store',
      playTop: 'Hent på', play: 'Google Play',
      soon: 'Kommer snart',
      website: 'Besøg siden',
      release: 'Udgivelse',
      daysLeft: (n) => (n === 1 ? 'om 1 dag' : `om ${n} dage`),
      today: 'i dag!',
      contact: 'Kontakt',
      locale: 'da-DK',
    },
    en: {
      eyebrow: 'Apps · Games · Ideas',
      featured: 'Main projects',
      other: 'Other projects',
      appStoreTop: 'Download on the', appStore: 'App Store',
      playTop: 'Get it on', play: 'Google Play',
      soon: 'Coming soon',
      website: 'Visit site',
      release: 'Release',
      daysLeft: (n) => (n === 1 ? 'in 1 day' : `in ${n} days`),
      today: 'today!',
      contact: 'Contact',
      locale: 'en-GB',
    },
  }

  const APPLE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.86-.76-1.47.02-2.83.86-3.59 2.17-1.53 2.66-.39 6.6 1.1 8.75.73 1.05 1.6 2.24 2.73 2.2 1.1-.05 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.4 1.2-2.46-.03-.01-2.3-.88-2.32-3.5zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.65-1.05 1.68-.92 2.67.97.08 1.96-.49 2.56-1.22z"/></svg>'
  const PLAY = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#34a853" d="M3.6 2.3 13.5 12 3.6 21.7c-.36-.2-.6-.58-.6-1.03V3.33c0-.45.24-.83.6-1.03z"/><path fill="#fbbc04" d="m17.1 8.4-3.6 3.6 3.6 3.6 4.06-2.31c.78-.44.78-1.14 0-1.58z"/><path fill="#ea4335" d="M13.5 12 3.6 21.7c.3.17.68.17 1.04-.03L17.1 15.6z"/><path fill="#4285f4" d="M13.5 12 17.1 8.4 4.64 2.33c-.36-.2-.74-.2-1.04-.03z"/></svg>'

  // Ikoner til sociale medier (enkle, ensfarvede)
  const SOCIAL = {
    youtube: { name: 'YouTube', icon: '<path d="M21.6 7.2a2.5 2.5 0 0 0-1.76-1.77C18.25 5 12 5 12 5s-6.25 0-7.84.43A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.76 1.77C5.75 19 12 19 12 19s6.25 0 7.84-.43a2.5 2.5 0 0 0 1.76-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z"/>' },
    instagram: { name: 'Instagram', icon: '<path d="M12 7.3A4.7 4.7 0 1 0 12 16.7 4.7 4.7 0 0 0 12 7.3zm0 7.7a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm4.9-8.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM12 3c-2.4 0-2.7 0-3.7.06C5.6 3.2 3.2 5.6 3.06 8.3 3 9.3 3 9.6 3 12s0 2.7.06 3.7c.14 2.7 2.54 5.1 5.24 5.24 1 .06 1.3.06 3.7.06s2.7 0 3.7-.06c2.7-.14 5.1-2.54 5.24-5.24.06-1 .06-1.3.06-3.7s0-2.7-.06-3.7C20.8 5.6 18.4 3.2 15.7 3.06 14.7 3 14.4 3 12 3zm0 1.6c2.4 0 2.6 0 3.6.06 1.9.09 3.65 1.85 3.74 3.74.06 1 .06 1.2.06 3.6s0 2.6-.06 3.6c-.09 1.9-1.85 3.65-3.74 3.74-1 .06-1.2.06-3.6.06s-2.6 0-3.6-.06c-1.9-.09-3.65-1.85-3.74-3.74C4.6 14.6 4.6 14.4 4.6 12s0-2.6.06-3.6C4.75 6.5 6.5 4.75 8.4 4.66 9.4 4.6 9.6 4.6 12 4.6z"/>' },
    tiktok: { name: 'TikTok', icon: '<path d="M16.6 3h-3.1v12.2a2.7 2.7 0 1 1-2.7-2.7c.25 0 .5.04.73.1V9.4a5.8 5.8 0 1 0 5.07 5.75V9.1A7.4 7.4 0 0 0 21 10.5V7.4a4.4 4.4 0 0 1-4.4-4.4z"/>' },
    facebook: { name: 'Facebook', icon: '<path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.86.25-1.45 1.5-1.45h1.5V4.5c-.27-.03-1.2-.1-2.2-.1-2.2 0-3.8 1.35-3.8 3.8v2.3H8v3h2.5V21z"/>' },
    x: { name: 'X', icon: '<path d="M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z"/>' },
    linkedin: { name: 'LinkedIn', icon: '<path d="M4.98 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM3.3 9h3.4v12H3.3zm5.6 0h3.3v1.7h.05c.46-.86 1.6-1.77 3.28-1.77 3.5 0 4.17 2.3 4.17 5.3V21h-3.4v-5.9c0-1.4-.03-3.2-1.95-3.2-1.95 0-2.25 1.52-2.25 3.1v6H8.9z"/>' },
    discord: { name: 'Discord', icon: '<path d="M19.3 5.3A16.7 16.7 0 0 0 15.1 4l-.2.4a12 12 0 0 1 3.6 1.8 12.6 12.6 0 0 0-13 0A12 12 0 0 1 9.1 4.4L8.9 4a16.7 16.7 0 0 0-4.2 1.3C2 9.3 1.3 13.2 1.6 17a16.8 16.8 0 0 0 5.1 2.6l1.1-1.7a10.8 10.8 0 0 1-1.7-.8l.4-.3a11.9 11.9 0 0 0 11 0l.4.3c-.55.33-1.1.6-1.7.8l1.1 1.7a16.8 16.8 0 0 0 5.1-2.6c.4-4.4-.7-8.3-3.1-11.7zM8.7 14.7c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm6.6 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z"/>' },
    link: { name: 'Link', icon: '<path d="M10.6 13.4a1 1 0 0 1 0-1.4l3.4-3.4a1 1 0 1 1 1.4 1.4L12 13.4a1 1 0 0 1-1.4 0zm-1.9 4.9a3.5 3.5 0 0 1-2.5-6l2.1-2.1a1 1 0 1 1 1.4 1.4l-2.1 2.1a1.5 1.5 0 0 0 2.1 2.1l2.1-2.1a1 1 0 1 1 1.4 1.4l-2.1 2.1a3.5 3.5 0 0 1-2.5 1.1zm7.2-4.6a1 1 0 0 1-.7-1.7l2.1-2.1a1.5 1.5 0 0 0-2.1-2.1l-2.1 2.1a1 1 0 1 1-1.4-1.4l2.1-2.1a3.5 3.5 0 0 1 5 5l-2.1 2.1a1 1 0 0 1-.8.3z"/>' },
  }

  function socialLinks(p) {
    const list = (Array.isArray(p.socials) ? p.socials : []).filter((s) => s && safeUrl(s.url))
    if (!list.length) return ''
    return `<div class="socials">${list.map((s) => {
      const def = SOCIAL[s.type] || SOCIAL.link
      const label = s.type === 'link' && s.label ? s.label : def.name
      return `<a class="social" href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener" aria-label="${esc(p.name)} på ${esc(label)}" title="${esc(label)}">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">${def.icon}</svg>${s.type === 'link' && s.label ? `<span>${esc(s.label)}</span>` : ''}</a>`
    }).join('')}</div>`
  }

  let lang = pickLang()
  let content = null

  function pickLang() {
    const q = new URLSearchParams(location.search).get('lang')
    if (q === 'da' || q === 'en') return q
    try { const s = localStorage.getItem('bndr-lang'); if (s === 'da' || s === 'en') return s } catch (e) {}
    return (navigator.language || 'da').toLowerCase().startsWith('da') ? 'da' : 'en'
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const t = (obj) => (obj && (obj[lang] || obj.da || obj.en)) || ''
  const safeUrl = (u) => (/^(https?:|mailto:|\/)/i.test(u || '') ? u : '')

  function storeButtons(p) {
    const u = UI[lang]
    const isApp = p.appStore || p.googlePlay || p.id === 'dagens-mission'
    if (!isApp) return ''
    const btn = (url, icon, top, name, cls) => url
      ? `<a class="store ${cls}" href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${icon}<span><small>${top}</small>${name}</span></a>`
      : `<span class="store ${cls} off" aria-disabled="true">${icon}<span><small>${u.soon}</small>${name}</span></span>`
    return `<div class="stores">${btn(p.appStore, APPLE, u.appStoreTop, u.appStore, 'apple')}${btn(p.googlePlay, PLAY, u.playTop, u.play, 'play')}</div>`
  }

  function releaseBlock(p) {
    if (!p.releaseDate) return ''
    const u = UI[lang]
    const d = new Date(p.releaseDate + 'T00:00:00')
    if (isNaN(d)) return ''
    const dateStr = d.toLocaleDateString(u.locale, { day: 'numeric', month: 'long', year: 'numeric' })
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const days = Math.round((d - today) / 86400000)
    const left = days > 0 ? u.daysLeft(days) : days === 0 ? u.today : ''
    return `<div class="release">
      <span class="release-label">${esc(t(p.releaseNote) || u.release)}</span>
      <span class="release-date">${esc(dateStr)}</span>
      ${left ? `<span class="release-left">${esc(left)}</span>` : ''}
    </div>`
  }

  function logo(p, size) {
    if (p.logo) return `<img class="logo" src="${esc(safeUrl(p.logo))}" alt="${esc(p.name)} logo" width="${size}" height="${size}" loading="lazy" />`
    return `<span class="logo logo-letter" style="--c:${esc(p.color || '#555')}" aria-hidden="true">${esc((p.name || '?')[0])}</span>`
  }

  function render() {
    const u = UI[lang]
    document.documentElement.lang = lang
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = u[el.dataset.i18n] })
    document.querySelectorAll('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)))
    if (!content) return

    const s = content.site || {}
    document.getElementById('tagline').textContent = t(s.tagline)
    document.getElementById('intro').textContent = t(s.intro)

    const projects = (content.projects || []).filter((p) => p.visible !== false)
    const featured = projects.filter((p) => p.featured)
    const other = projects.filter((p) => !p.featured)

    document.getElementById('featured').innerHTML = featured.map((p) => `
      <article class="card big" style="--c:${esc(p.color || '#333')}">
        <div class="card-glow" aria-hidden="true"></div>
        <div class="card-head">
          ${logo(p, 88)}
          <div>
            <h3>${esc(p.name)}</h3>
            ${t(p.status) ? `<span class="status">${esc(t(p.status))}</span>` : ''}
          </div>
        </div>
        <p class="desc">${esc(t(p.description))}</p>
        ${releaseBlock(p)}
        ${storeButtons(p)}
        ${socialLinks(p)}
        ${p.website ? `<a class="link" href="${esc(safeUrl(p.website))}" target="_blank" rel="noopener">${u.website} →</a>` : ''}
      </article>`).join('')

    const ow = document.getElementById('other-wrap')
    ow.hidden = other.length === 0
    document.getElementById('other').innerHTML = other.map((p) => `
      <article class="card small" style="--c:${esc(p.color || '#333')}">
        ${logo(p, 48)}
        <div>
          <h3>${esc(p.name)} ${t(p.status) ? `<span class="status">${esc(t(p.status))}</span>` : ''}</h3>
          <p class="desc">${esc(t(p.description))}</p>
          ${storeButtons(p)}
          ${socialLinks(p)}
          ${p.website ? `<a class="link" href="${esc(safeUrl(p.website))}" target="_blank" rel="noopener">${u.website} →</a>` : ''}
        </div>
      </article>`).join('')

    const c = document.getElementById('contact')
    if (s.contactEmail) {
      c.hidden = false
      c.href = 'mailto:' + s.contactEmail
      c.textContent = `${u.contact}: ${s.contactEmail}`
    } else c.hidden = true
  }

  document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => {
    lang = b.dataset.lang
    try { localStorage.setItem('bndr-lang', lang) } catch (e) {}
    render()
  }))
  document.getElementById('year').textContent = new Date().getFullYear()

  async function load() {
    for (const url of ['/api/content', '/content.default.json']) {
      try {
        const r = await fetch(url, { cache: 'no-store' })
        if (r.ok) { content = await r.json(); break }
      } catch (e) {}
    }
    render()
  }
  render()
  load()
})()
