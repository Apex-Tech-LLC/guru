/* Drawing code shared by every screen of the prototype. The markup it returns is the contract for the React parts. */
/* Every screen is a function in S that returns markup: index.html?s=<name>&t=<light|dark> */
const S = {}
const ICONS = {
  left: '<path d="M14.5 5.500 8 12l6.500 6.500"/>', right: '<path d="M9.500 5.500 16 12l-6.500 6.500"/>', down: '<path d="m6 9.500 6 6 6-6"/>',
  share: '<path d="M12 14.500V3.750M8 7.250l4-3.750 4 3.750M5 12v6.250c0 1 .75 1.750 1.750 1.750h10.500c1 0 1.750-.75 1.750-1.750V12"/>',
  plan: '<rect x="3.750" y="5" width="16.500" height="15" rx="2.750"/><path d="M3.750 9.750h16.500M8 3v3.500M16 3v3.500M8 13.500h.01M12 13.500h.01M16 13.500h.01M8 16.750h.01M12 16.750h.01"/>',
  add: '<path d="M20.250 11.250V7.750C20.250 6.200 19 5 17.500 5h-11C5 5 3.750 6.200 3.750 7.750v9.500C3.750 18.800 5 20 6.500 20h5M3.750 9.750h16.500M8 3v3.500M16 3v3.500M17.750 14.500v6.500M14.500 17.750H21"/>',
  people: '<circle cx="9" cy="8" r="3.500"/><path d="M2.750 19.500c.4-3.700 2.800-5.750 6.250-5.750s5.850 2.050 6.250 5.750M15.750 4.800a3.500 3.500 0 0 1 0 6.400M17.750 14.200c2 .8 3.200 2.600 3.500 5.300"/>',
  ask: '<path d="M6.500 4.500h11A2.750 2.750 0 0 1 20.250 7.250v6.500a2.750 2.750 0 0 1-2.750 2.750h-6L7 20.250V16.500h-.5a2.750 2.750 0 0 1-2.750-2.750v-6.500A2.750 2.750 0 0 1 6.500 4.500Z"/>',
  me: '<circle cx="12" cy="8.250" r="4"/><path d="M4.500 20.250c.5-4.100 3.400-6.250 7.500-6.250s7 2.150 7.500 6.250"/>',
  edit: '<path d="m4.500 19.500.9-3.900L16.200 4.800a1.900 1.900 0 0 1 2.700 0l.3.3a1.900 1.900 0 0 1 0 2.700L8.400 18.600ZM14.500 6.500l3 3"/>',
  check: '<path d="m5 12.750 4.500 4.500L19 7.500"/>', cross: '<path d="m6.500 6.500 11 11M17.500 6.500l-11 11"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.750" cy="10.750" r="6.250"/><path d="m15.500 15.500 4.750 4.750"/>',
  send: '<path d="M12 19V5.250M6 11l6-6 6 6"/>',
  phone: '<path d="M6.200 3.750h2.300c.5 0 .9.3 1.100.75l1.300 3.300c.2.500 0 1-.4 1.300L8.900 10.300c1 2.100 2.700 3.800 4.800 4.800l1.200-1.600c.3-.4.8-.6 1.300-.4l3.300 1.300c.45.2.75.6.75 1.100v2.300c0 1.350-1.100 2.450-2.450 2.450C10.200 20.250 3.750 13.800 3.750 6.200c0-1.350 1.100-2.450 2.450-2.450Z"/>',
  mail: '<rect x="3.500" y="5.250" width="17" height="13.500" rx="2.500"/><path d="m4.250 7 6.400 5.100c.8.630 1.900.63 2.700 0L19.750 7"/>',
  text: '<path d="M12 4.500c4.700 0 8.250 3 8.250 7s-3.550 7-8.250 7c-1 0-2-.13-2.900-.4L4.500 19.750l1.200-3.600C4.450 14.950 3.750 13.300 3.750 11.500c0-4 3.550-7 8.250-7Z"/>',
  clock: '<circle cx="12" cy="12" r="8.250"/><path d="M12 7.250V12l3 2"/>', pin: '<path d="M12 21c4.300-4.500 6.500-8 6.500-11a6.500 6.500 0 0 0-13 0c0 3 2.200 6.500 6.500 11Z"/><circle cx="12" cy="10" r="2.400"/>',
  bell: '<path d="M6.250 16.500V11a5.750 5.750 0 0 1 11.500 0v5.500l1.500 1.750H4.750ZM10 20.750c1.200.7 2.800.7 4 0"/>',
  gift: '<path d="M4.250 8.250h15.500v3.500H4.250ZM5.500 11.750v7c0 .7.550 1.250 1.250 1.250h10.500c.7 0 1.250-.55 1.250-1.250v-7M12 8.250V20M12 8.250c-3.500 0-5.250-1-5.250-2.600C6.750 3.300 11 3 12 8.250c1-5.250 5.250-4.950 5.250-2.600 0 1.600-1.750 2.600-5.250 2.600Z"/>',
  note: '<path d="M6.500 3.750h11c.7 0 1.250.55 1.250 1.250v9.750l-5.500 5.500H6.500c-.7 0-1.250-.55-1.250-1.250V5c0-.7.55-1.250 1.250-1.250ZM13.250 20v-5.250h5.250M8.750 8.250h6.500M8.750 11.750h4"/>',
  goal: '<circle cx="12" cy="12" r="8.250"/><circle cx="12" cy="12" r="4.250"/><path d="M12 12h.01"/>',
  save: '<path d="M12 3.750v11M8 11l4 4 4-4M4.750 16.500v1.750c0 1 .75 1.750 1.750 1.750h11c1 0 1.750-.75 1.750-1.750V16.500"/>',
  open: '<path d="M12 15V4M8 7.750 12 4l4 3.750M4.750 16.500v1.750c0 1 .75 1.750 1.750 1.750h11c1 0 1.750-.75 1.750-1.750V16.500"/>',
  trash: '<path d="M4.500 6.750h15M9.500 6.500V4.750c0-.55.45-1 1-1h3c.55 0 1 .45 1 1V6.500M6.500 6.750l.8 12c.05.700.6 1.250 1.300 1.250h6.800c.7 0 1.250-.55 1.300-1.250l.8-12M10 10.500v6M14 10.500v6"/>',
  moon: '<path d="M19.750 14.250A8.250 8.250 0 0 1 9.750 4.250a8.250 8.250 0 1 0 10 10Z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.750v2M12 19.250v2M2.750 12h2M19.250 12h2M5.450 5.450l1.400 1.400M17.150 17.150l1.400 1.400M5.450 18.550l1.400-1.400M17.150 6.850l1.400-1.400"/>',
  info: '<circle cx="12" cy="12" r="8.250"/><path d="M12 11v5M12 8h.01"/>', more: '<path stroke-width="2.750" d="M5.500 12h.01M12 12h.01M18.500 12h.01"/>',
  lock: '<rect x="5" y="10.500" width="14" height="9.750" rx="2.250"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>', copy: '<rect x="8.500" y="8.500" width="11.750" height="11.750" rx="2.250"/><path d="M15.500 8.500V6A2.250 2.250 0 0 0 13.250 3.750H6A2.250 2.250 0 0 0 3.750 6v7.250A2.250 2.250 0 0 0 6 15.500h2.500"/>',
  redo: '<path d="M19.500 5v4.500H15M19.250 9.500a7.750 7.750 0 1 0 .5 3.750"/>', talk: '<path d="M8 4h8a3.500 3.500 0 0 1 3.500 3.500v2A3.500 3.500 0 0 1 16 13h-3l-3.500 3v-3H8a3.500 3.500 0 0 1-3.500-3.500v-2A3.500 3.500 0 0 1 8 4ZM8 19.750h8"/>',
  home: '<rect x="4" y="4" width="16" height="16" rx="4.250"/><path d="M12 8.500v7M8.500 12h7"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>', up: '<path d="m6 14.500 6-6 6 6"/>',
  web: '<circle cx="12" cy="12" r="8.250"/><path d="m15.750 8.250-2.250 5.250-5.250 2.250 2.250-5.250Z"/>',
  star: '<path d="M12 3.500c.6 4.700 3.100 7.400 8 8.500-4.900 1.100-7.400 3.800-8 8.500-.6-4.700-3.100-7.400-8-8.500 4.900-1.100 7.400-3.800 8-8.500Z"/>',
}
const ic = (n, c = '') => `<svg class="g-ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] ?? ''}</svg>`
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const WORD = { best: 'Best', good: 'Good', even: 'Ordinary', careful: 'Careful' }
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s
const DAYS3 = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const keyOf = iso => DAYS3[new Date(iso + 'T12:00').getDay()]
const clock = m => { const h = Math.floor(m / 60) % 24, k = m % 60; return `${h % 12 || 12}${k ? ':' + String(k).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}` }
let uid = 0

/* The real moon of that night: lit part, waxing to the right as seen from the north */
function moon({ lit, waxing }, r = 9) {
  const k = Math.max(0, Math.min(1, lit > 1 ? lit / 100 : lit)), rx = (r * Math.abs(1 - 2 * k)).toFixed(2), c = r + 1
  const shape = k < .02 ? '' : k > .98 ? `<circle cx="${c}" cy="${c}" r="${r}" fill="currentColor"/>`
    : `<path d="M${c} ${c - r}A${r} ${r} 0 0 1 ${c} ${c + r}A${rx} ${r} 0 0 ${k < .5 ? 0 : 1} ${c} ${c - r}Z" fill="currentColor" ${waxing ? '' : `transform="matrix(-1 0 0 1 ${2 * c} 0)"`}/>`
  return `<svg class="g-moon" width="${2 * c}" height="${2 * c}" viewBox="0 0 ${2 * c} ${2 * c}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.25" stroke-opacity=".8"/>${shape}</svg>`
}

/* The curve of a day. W is the real width in pixels, so lines and letters are never stretched */
function tide(d, { now = null, W = 390, H = 184, v = 'b', on = true, slot = null, labels = true, draws = false } = {}) {
  const top = labels ? 28 : 10, foot = labels ? 42 : 8, base = H - foot, id = 't' + uid++
  const span = d.to - d.from, x = m => (m - d.from) / span * W
  const lv = d.pts.map(p => p[1]), lo = Math.min(28, ...lv) - 6, hi = Math.max(78, ...lv), y = l => top + (base - top) * (1 - (l - lo) / (hi - lo))
  const at = m => { const i = Math.max(0, Math.min(d.pts.length - 1, Math.round((m - d.from) / (d.pts[1][0] - d.pts[0][0])))); return d.pts[i] }
  const P = a => a.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('')
  const A = a => `${P(a)}L${x(a.at(-1)[0]).toFixed(1)} ${base}L${x(a[0][0]).toFixed(1)} ${base}Z`
  const seg = w => d.pts.filter(p => p[0] >= w.a && p[0] <= w.b)
  const F = on ? '#fff' : 'var(--accent)', back = on ? 'var(--ink)' : 'var(--canvas)', words = on ? '#fff' : 'var(--text)'
  const best = d.windows.find(w => w.kind === 'best'), good = d.windows.filter(w => w.kind === 'good'), bad = d.windows.filter(w => w.kind === 'careful')
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><defs>
<pattern id="${id}h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" stroke="${F}" stroke-width="2.200" stroke-opacity=".8"/></pattern>
<linearGradient id="${id}g" x1="0" y1="${top}" x2="0" y2="${base}" gradientUnits="userSpaceOnUse"><stop stop-color="${F}" stop-opacity="${on ? .26 : .2}"/><stop offset="1" stop-color="${F}" stop-opacity="${on ? .1 : .07}"/></linearGradient></defs>`
  const nx = now === null ? null : x(now)
  if (now !== null) s += `<clipPath id="${id}p"><path d="M0 0H${nx}V${H}H0Z"/></clipPath><clipPath id="${id}f"><path d="M${nx} 0H${W}V${H}H${nx}Z"/></clipPath>`
  let body = `<path d="${A(d.pts)}" fill="url(#${id}g)"/>`
  for (const w of bad) body += `<path d="${A(seg(w))}" fill="url(#${id}h)"/>`
  for (const w of good) body += v === 'a' ? `<path d="${A(seg(w))}" fill="${F}" fill-opacity=".36"/>`
    : v === 'b' ? `<path d="${A(seg(w))}" fill="${F}" fill-opacity=".36"/><path d="${P(seg(w))}" fill="none" stroke="${F}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<path d="${A(seg(w))}" fill="${F}" fill-opacity=".62"/>`
  if (best) body += `<path d="${A(seg(best))}" fill="${on ? '#fff' : 'var(--fill)'}"/>`
  body += `<path d="${P(d.pts)}" fill="none" stroke="${F}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`
  s += now === null ? `<g${draws ? ' class="g-draw"' : ''}>${body}</g>` : `<g${draws ? ' class="g-draw"' : ''}><g clip-path="url(#${id}p)" opacity=".5">${body}</g><g clip-path="url(#${id}f)">${body}</g></g>`
  if (slot) s += `<rect x="${x(slot.a)}" y="${top - 6}" width="${x(slot.b) - x(slot.a)}" height="${base - top + 6}" rx="4" fill="none" stroke="${words}" stroke-width="2"/>`
  s += `<path d="M0 ${base}H${W}" stroke="${F}" stroke-width="1.500" stroke-opacity=".9"/>`
  if (labels) for (const m of d.meetings ?? []) s += `<rect x="${x(m.a) + .5}" y="${base + 5}" width="${Math.max(7, x(m.b) - x(m.a) - 1)}" height="5" rx="2.500" fill="${F}"/>`
  if (now !== null) { const p = at(now); s += `<path d="M${nx} ${y(p[1])}V${base}" stroke="${F}" stroke-width="1.750"/><circle cx="${nx}" cy="${y(p[1])}" r="6.500" fill="${F}" stroke="${back}" stroke-width="3"/>` }
  if (labels) {
    // Best first, then Careful, then Good. A word that would touch another one is left out, the row below still names it
    const taken = [], wide = { Best: 29, Good: 34, Careful: 48 }
    for (const w of [best, ...bad, ...good].filter(Boolean)) {
      const word = WORD[w.kind], half = wide[word] / 2, mid = Math.max(half + 8, Math.min(W - half - 8, x((w.a + w.b) / 2)))
      const near = d.pts.filter(p => Math.abs(x(p[0]) - mid) <= half + 2), yy = Math.max(13, Math.min(...near.map(p => y(p[1]))) - 11)
      if (taken.some(t => Math.abs(t[0] - mid) < t[1] + half + 7 && Math.abs(t[2] - yy) < 17)) continue
      if (now !== null && Math.abs(nx - mid) < half + 9 && Math.abs(y(at(now)[1]) - yy) < 14) continue
      taken.push([mid, half, yy])
      s += `<text x="${mid}" y="${yy}" text-anchor="middle" fill="${words}"${now !== null && w.b <= now ? ' fill-opacity=".72"' : ''}>${word}</text>`
    }
    for (let h = Math.ceil((d.from + 30) / 180) * 180; h < d.to - 20; h += 180) if (now === null || Math.abs(x(h) - nx) > 40)
      s += `<text class="is-hour" x="${x(h)}" y="${H - 9}" text-anchor="middle" fill="${words}">${clock(h)}</text>`
    if (now !== null) { const px = Math.max(25, Math.min(W - 25, nx)); s += `<rect x="${px - 20}" y="${H - 26}" width="40" height="21" rx="10.500" fill="${F}"/><text x="${px}" y="${H - 11}" text-anchor="middle" fill="${on ? 'var(--ink-deep)' : 'var(--canvas)'}">Now</text>` }
  }
  return s + '</svg>'
}

const HUMP = 'M0 28C9 28 10 4 18 4S27 28 36 28', FLAT = 'M0 19C7 19 10 14 18 14S29 19 36 19'
const SWATCH = {
  best: `<path data-f="best" d="${HUMP}Z"/>`, good: `<path data-f="good" d="${HUMP}Z"/><path data-f="line" d="M9.500 18.500C12 11 13.500 5 18 5S24 11 26.500 18.500"/>`,
  even: `<path data-f="even" d="${FLAT}V28H0Z"/><path data-f="thin" d="${FLAT}"/>`,
  careful: `<path data-f="thin" d="M3 17L8.4 11.6M3 23.2 11.1 15.1M4.9 27.5L13.8 18.6M11.2 27.4 17.5 21.1M17.4 27.4L32.9 11.9M23.5 27.5 32.9 18.1M29.7 27.5L32.9 24.3"/><path data-f="line" d="M3 7L5.5 7.6L8 9.5L10.5 12.6L13 16L15.5 18.5L18 19.5L20.5 18.5L23 16L25.5 12.6L28 9.5L30.5 7.6L33 7"/>`,
}
const sw = k => `<svg class="g-sw" data-k="${k}" viewBox="0 0 36 30" aria-hidden="true">${SWATCH[k]}</svg>`
const cell = (l, c = 'is-tiny') => `<i class="g-cell ${c}" data-l="${l}"></i>`
const mini = (iso, c = '') => `<span class="g-mini ${c}" data-day="${keyOf(iso)}" aria-hidden="true">${+iso.slice(8)}</span>`
const mark = (p, c = '') => `<span class="g-mark ${c}" data-day="${p.key}" aria-hidden="true">${p.initials}</span>`
const kindtag = (k, t) => `<span class="g-kindtag">${sw(k)}${t}</span>`
const wave = '<svg class="g-wave" viewBox="0 0 64 20" aria-hidden="true"><path d="M-32 15C-26 15-24 5-16 5S-6 15 0 15 8 5 16 5 26 15 32 15 40 5 48 5 58 15 64 15 72 5 80 5 90 15 96 15"/></svg>'
const busy = (text, c = '') => `<button class="g-btn ${c}" aria-busy="true">${wave}${text}</button>`
const ib = (icon, label, c = '') => `<button class="g-ib ${c}" aria-label="${label}">${ic(icon)}</button>`
const btn = (text, c = '', icon = '') => `<button class="g-btn ${c}">${icon ? ic(icon, 'is-s') : ''}${text}</button>`
const link = (text, icon = 'right') => `<button class="g-link">${text}${icon ? ic(icon, 'is-s') : ''}</button>`
const chip = (text, on = false, icon = '') => `<button class="g-chip" aria-pressed="${on}">${icon ? ic(icon, 'is-s') : ''}${text}</button>`
const seg = (items, on) => `<div class="g-seg" role="tablist">${items.map(t => `<button role="tab" aria-selected="${t === on}">${t}</button>`).join('')}</div>`
const sec = (title, body, { end = '', c = '', order = '' } = {}) => `<section class="g-sec ${c}"${order !== '' ? ` style="order:${order}"` : ''}>${title ? `<div class="g-sec-h"><h2 class="g-h">${title}</h2>${end}</div>` : ''}${body}</section>`
const row = ({ lead = '', title, sub = '', end = '', tag = 'div', c = '' }) => `<${tag} class="g-row ${c}">${lead}<span class="g-row-t"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span>${end}</${tag}>`
const rows = a => `<div class="g-rows">${a.join('')}</div>`
const chev = ic('right', 'is-s g-chev')
const doskip = (d, order = '') => `<section class="g-sec g-ds"${order !== '' ? ` style="order:${order}"` : ''}><div class="g-ds-in"><div><h3>${ic('check', 'is-s')}Do</h3><ul>${d.do.map(t => `<li>${t}</li>`).join('')}</ul></div><div><h3>${ic('cross', 'is-s')}Skip</h3><ul>${d.skip.map(t => `<li>${t}</li>`).join('')}</ul></div></div></section>`

function leaf(d, { title = 'Today', now = null, lunar = true, foot = null } = {}) {
  const n = foot ?? (d.next ? { k: d.next.kind, time: d.next.when, text: `${d.next.kind === 'best' ? 'Best' : 'Good'} for ${d.next.title}`, add: true } : null)
  return `<section class="g-leaf" data-day="${d.key}" data-date="${d.date}" aria-label="${d.weekday}, ${d.numeral} ${d.month}">
<header class="g-bind"><h1>${title}</h1>${ib('left', 'The day before')}${ib('right', 'The next day')}${ib('share', 'Share this day')}</header>
<i class="g-torn" data-day="${keyOf(addDays(d.date, -1))}"></i>
<div class="g-page">
<div class="g-date"><b class="g-num">${d.numeral}</b><div class="g-date-t"><span class="g-date-w">${d.weekday}</span><span>${d.month}</span>${lunar ? `<span class="g-date-l" aria-label="Lunar date ${d.lunar}">${moon(d.moon, 7)}${d.lunar}</span>` : ''}<span class="g-kind">${cell(d.level)}${d.kind}</span></div></div>
<p class="g-say ${d.say.length > 84 ? 'is-long' : ''}">${d.say}</p>
<div class="g-tide" data-tide="${d.date}" data-now="${now ?? ''}" role="slider" tabindex="0" aria-label="The hours of ${d.weekday}"></div>
${n ? `<div class="g-next">${sw(n.k)}<div class="g-next-t"><b>${n.time}</b>${n.text}</div>${n.add ? ib('add', 'Add this time to your calendar', 'is-on') : ''}</div>` : ''}
</div>
<i class="g-under is-1" data-day="${keyOf(addDays(d.date, 1))}"></i><i class="g-under" data-day="${keyOf(addDays(d.date, 2))}"></i>
</section>`
}

const TABS = [['Today', 0], ['Plan', 'plan'], ['People', 'people'], ['Ask', 'ask'], ['Me', 'me']]
const tabs = (on, n = 7) => `<nav class="g-tabs" aria-label="Main"><span class="g-rail-w">GURU</span>${TABS.map(([t, i]) => `<a class="g-tab" href="#"${t === on ? ' aria-current="page"' : ''}><span class="g-tab-i">${i ? ic(i) : `<span class="g-tab-d">${n}</span>`}</span>${t}</a>`).join('')}</nav>`
const shell = (on, body) => `<div class="g-shell">${on ? tabs(on) : ''}<main class="g-main">${body}</main></div>`
const bar = (title, end = '', back = false) => `<header class="g-bar ${back ? 'is-back' : ''}">${back ? ib('left', 'Back') : ''}<h1 class="g-title">${title}</h1>${end}</header>`
const sheet = (title, body, foot = '') => `<div class="g-veil"></div><div class="g-sheet" role="dialog" aria-modal="true" aria-label="${title}"><div class="g-sheet-h"><h2 class="g-title">${title}</h2>${ib('cross', 'Close')}</div><div class="g-sheet-b">${body}</div>${foot ? `<div class="g-sheet-f">${foot}</div>` : ''}</div>`
/* Three answers. Shapes: a kind of hour for "How did it go?", a fuller or emptier circle for "Did today match?" */
const ring = v => `<i class="g-ring" data-v="${v}"></i>`
const answers = (labels, shapes, on = -1) => `<div class="g-answers" role="group">${labels.map((t, i) => `<button class="g-answer" aria-pressed="${i === on}">${typeof shapes[i] === 'number' ? ring(shapes[i]) : sw(shapes[i])}${t}</button>`).join('')}</div>`
const legend = items => items.map(([k, t]) => `<span>${typeof k === 'string' && SWATCH[k] ? sw(k) : k}${t}</span>`).join('')
const dots = (n, of) => `<span class="g-dots" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'is-on' : ''}"></i>`).join('')}</span>`
const check = (title, on = false) => `<button class="g-check" role="checkbox" aria-checked="${on}" aria-label="${title}"><i>${ic('check', 'is-s')}</i></button>`
const goal = (title, on, sub = '') => row({ lead: check(title, on), title, sub })
const toggle = (label, on) => `<button class="g-switch" role="switch" aria-checked="${on}" aria-label="${label}"></button>`
const fold = (title, body, open = false) => `<details class="g-more"${open ? ' open' : ''}><summary>${title}${ic('down', 'is-s')}</summary>${body}</details>`
/* Fields under each other */
const form = (...fields) => `<div class="g-form">${fields.join('')}</div>`
const field = (label, control, hint = '', id = 'f' + uid++) => `<div class="g-field"><label for="${id}">${label}</label>${control.replace(/<(input|textarea|select)/, `<$1 id="${id}"`)}${hint ? `<p class="g-hint">${hint}</p>` : ''}</div>`
const group = (label, control, hint = '') => `<div class="g-field" role="group" aria-label="${label}"><span class="g-lab">${label}</span>${control}${hint ? `<p class="g-hint">${hint}</p>` : ''}</div>`
const toast = (text, action = '', close = false) => `<div class="g-toast" role="status"><span>${text}</span>${action ? `<button>${action}</button>` : ''}${close ? `<button class="g-toast-x" aria-label="Close">${ic('cross', 'is-s')}</button>` : ''}</div>`
const banner = (title, text, action) => `<div class="g-banner" role="alert"><span><b>${title}</b> ${text}</span>${action}</div>`
/* On top of a form that was left half finished and is opened again */
const started = '<div class="g-note is-left"><p>You started this earlier.</p><button class="g-link">Start over</button></div>'
const input = (value = '', placeholder = '', more = '') => `<input class="g-input" value="${esc(value)}" placeholder="${esc(placeholder)}" ${more}>`
const area = (value = '', placeholder = '', c = '', rowsN = 3) => `<textarea class="g-area ${c}" rows="${rowsN}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
const select = (value, more = '') => `<select class="g-select" ${more}><option>${value}</option></select>`
