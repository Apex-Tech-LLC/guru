/* Puts one screen on the page, makes the curve readable by touch and lets the leaf be turned.
   index.html?s=<screen>&t=<light|dark>&v=<variant>, &kb=300 stands for an open keyboard of that height,
   &whole puts the fixed bars at the end, for one picture of the whole page */
const q = new URLSearchParams(location.search), name = q.get('s') ?? 'today', root = document.documentElement
root.dataset.theme = q.get('t') ?? 'light'
const made = S[name]({ v: q.get('v') ?? undefined }), tidy = html => html.replace(/(\d) (am|pm)\b/g, '$1\u00a0$2')
const app = document.createElement('div')
app.className = 'g-app'; root.dataset.day = made.day; app.innerHTML = tidy(made.html)
if (q.has('whole')) {
  const s = document.createElement('style'); s.textContent = '@media(max-width:699px){.g-tabs,.g-step-f,.g-compose{position:static!important}.g-tabs{order:2}.g-compose{order:1}.g-ask{padding-bottom:0!important}.g-main{padding-bottom:2rem!important}}'; document.head.append(s)
}
document.body.append(app)
function draw(draws = false) {
  for (const el of app.querySelectorAll('[data-tide]')) {
    const d = G.days[el.dataset.tide] ?? G[el.dataset.tide], now = el.dataset.now ? +el.dataset.now : null, W = el.clientWidth
    const slot = el.dataset.slot ? { a: +el.dataset.slot.split('-')[0], b: +el.dataset.slot.split('-')[1] } : null
    const H = el.dataset.h === 'fill' ? el.clientHeight : +(el.dataset.h ?? 184), on = !!el.closest('.g-leaf,.g-pic')
    el.innerHTML = tide(d, { now, W, H, v: made.v ?? 'b', on, slot, labels: el.dataset.labels !== '0', draws: draws && on })
    const box = el.parentElement.querySelector('.g-next'), keep = box?.innerHTML
    const read = e => {
      const r = el.getBoundingClientRect(), m = Math.round((d.from + (e.clientX - r.left) / r.width * (d.to - d.from)) / 10) * 10, t = Math.max(d.from, Math.min(d.to, m))
      const w = d.windows.find(x => t >= x.a && t <= x.b)
      let line = el.querySelector('.g-read'); if (!line) { line = document.createElement('i'); line.className = 'g-read'; el.append(line) }
      line.style.left = (t - d.from) / (d.to - d.from) * 100 + '%'
      if (box) box.innerHTML = `${sw(w?.kind ?? 'even')}<div class="g-next-t"><b>${clock(t)}</b>${w ? (w.kind === 'careful' ? 'Careful. ' + w.title : `${WORD[w.kind]} for ${w.title}`) : 'An ordinary hour'}</div>`
    }
    const stop = () => { el.querySelector('.g-read')?.remove(); if (box && keep) box.innerHTML = keep }
    el.onpointerdown = e => { el.setPointerCapture(e.pointerId); read(e) }
    el.onpointermove = e => { if (e.pointerType === 'mouse' || e.buttons) read(e) }
    el.onpointerup = el.onpointercancel = el.onpointerleave = stop
  }
}

/* Turning the page. kind 'day' is the slow tear of a new morning, 'step' the quick one of the arrows */
function turn(n, kind = 'step') {
  const old = app.querySelector('.g-leaf[data-date]'), d = old && G.days[addDays(old.dataset.date, n)]; if (!d) return
  const today = d.date === G.today, b = d.windows.find(w => w.kind === 'best') ?? d.windows.find(w => w.kind === 'good'), box = document.createElement('div')
  box.innerHTML = tidy(leaf(d, today ? { now: 848 } : { title: d.weekday, foot: b ? { k: b.kind, time: b.when, text: `${WORD[b.kind]} for ${b.title}`, add: true } : null }))
  const neu = box.firstElementChild, gone = document.createElement('div')
  gone.className = `g-tear ${n < 0 ? 'is-back' : kind === 'step' ? 'is-fast' : ''}`; gone.dataset.day = old.dataset.day; gone.ariaHidden = 'true'; gone.inert = true
  gone.append(old.querySelector('.g-page').cloneNode(true)); neu.querySelector('.g-page').before(gone); old.replaceWith(neu)
  root.dataset.day = d.key; draw(kind === 'day'); hands(neu)
  const end = () => gone.remove(), moving = n < 0 ? neu.querySelector(':scope>.g-page') : gone
  moving.addEventListener('animationend', e => e.target === moving && end()); app.addEventListener('pointerdown', end, { once: true })
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) end()
}
function hands(l) { const [before, next] = l.querySelectorAll('.g-bind>.g-ib'); before.onclick = () => turn(-1); next.onclick = () => turn(1) }

/* An open keyboard: how much of the bottom it covers, and the height that is left */
if (q.has('kb')) {
  const kb = +q.get('kb'); root.dataset.kb = ''; root.style.setProperty('--kb', kb + 'px'); root.style.setProperty('--see', innerHeight - kb + 'px')
  const keys = document.createElement('div'); keys.style.cssText = `position:fixed;z-index:99;inset:auto 0 0;height:${kb}px;background:#9aa0a8`; document.body.append(keys)
}
document.fonts.ready.then(() => {
  draw(true); made.after?.(app); for (const l of app.querySelectorAll('.g-leaf[data-date]')) hands(l)
  root.dataset.ready = '1'
})
/* Each curve watches its own width, so it is never drawn for a width it no longer has */
const widths = new WeakMap(), watch = new ResizeObserver(es => { if (es.some(e => { const w = Math.round(e.contentRect.width), old = widths.get(e.target); widths.set(e.target, w); return old !== undefined && old !== w })) { draw(); dispatchEvent(new Event('redraw')) } })
for (const el of app.querySelectorAll('[data-tide],[data-year]')) watch.observe(el)
