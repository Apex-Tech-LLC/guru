/* Plan: week, month, year, life, and the sheets "Find a good day" and "A date to remember" */
const plan = (on, a, b = '') => shell('Plan', `${bar('Plan', btn('Find a day', 'is-quiet is-small', 'search'))}<div class="g-view is-two"><div class="g-full">${seg(['Week', 'Month', 'Year', 'Life'], on)}</div>${b ? `<div class="g-a">${a}</div><div class="g-b">${b}</div>` : `<div class="g-full">${a}</div>`}</div>`)
const range = (title, back, next) => `<div class="g-range"><h2 class="g-h">${title}</h2>${ib('left', back)}${ib('right', next)}</div>`
const MARK = { meeting: 'clock', birthday: 'gift', 'follow-up': 'check', goal: 'goal', moon: 'moon', date: 'plan' }
const marks = (ms, n = 9) => ms.slice(0, n).map(m => `<span class="g-fact">${ic(MARK[m.kind], 'is-s')}${m.text}</span>`).join('')
const bestLine = (d, long) => d.best ? `<span class="g-fact">${sw('best')}Best ${d.best.when}${long ? ` for ${d.best.title}` : ''}</span>` : ''
const MONTHS = 'January February March April May June July August September October November December'.split(' ')
const nice = iso => `${+iso.slice(8)} ${MONTHS[+iso.slice(5, 7) - 1]}`

const weekRow = d => `<a class="g-wd" href="#"${d.when === 'today' ? ' aria-current="date"' : ''}><i class="g-cell is-day" data-l="${d.level}"><b>${d.numeral}</b><small>${G.month.days.find(x => x.date === d.date)?.lunar ?? ''}</small></i><span class="g-wd-t"><span class="g-wd-h"><b>${d.when === 'today' ? 'Today' : d.weekday}</b><span>${d.kind}</span></span><span class="g-voice is-s">${d.line}</span>${bestLine(d)}${marks(d.marks)}</span></a>`
/* On the last day of the week and the day after it, GURU asks how it was (variant open). On other days it only shows what you wrote */
S.week = ({ v } = {}) => ({ day: 'thu', html: plan('Week', `
<p class="g-voice g-lede">${G.week.line}</p>${range('7 to 13 January', 'The week before', 'The next week')}
<div class="g-rows g-week">${G.week.days.map(weekRow).join('')}</div>`, `
${goals('', 'is-first')}
${v === 'open' ? sec('Look back on the week', `<p class="g-sub">Three short answers. Last week you wrote: “Say no to one thing.”</p><div class="g-btns g-foot">${btn('Answer now', 'is-quiet is-small')}</div>`) : sec('Last week you wrote', `<p class="g-voice is-s">“Say no to one thing.”</p>`)}`) })

const monthCell = (d, on) => `<button class="g-cell is-date" role="gridcell" data-l="${d.level}" data-when="${d.when}" aria-selected="${on}" aria-label="${nice(d.date)}, ${d.quality} day${d.marks.length ? ', ' + d.marks.map(m => m.text).join(', ') : ''}"><b>${d.numeral}</b>${d.marks.length ? '<i class="g-dot"></i>' : ''}${d.lunar ? `<small>${d.lunar}</small>` : ''}</button>`
const monthGrid = on => `<div class="g-month" role="grid" aria-label="${G.month.title}">${'SMTWTFS'.split('').map(w => `<span class="g-month-w" aria-hidden="true">${w}</span>`).join('')}${'<span></span>'.repeat(G.month.blanks)}${G.month.days.map(d => monthCell(d, d.date === on)).join('')}</div>
<div class="g-legend g-legend-m">${[1, 2, 3].map((l, i) => `<span><i class="g-cell is-key" data-l="${l}"></i>${['Slow', 'Steady', 'Strong'][i]}</span>`).join('')}<span><i class="g-dot is-key"></i>Plans</span></div>`
const chosen = iso => { const d = G.plan[iso]; return `<div class="g-card g-pick"><div class="g-pick-h">${mini(iso)}<div><p class="g-h">${d.when === 'today' ? 'Today' : d.weekday + ', ' + nice(iso)}</p><p class="g-sub">${d.kind}</p></div></div><p class="g-voice is-s">${d.line}</p>${bestLine(d, true)}${marks(d.marks)}${btn('Open the day', 'is-quiet is-wide')}</div>` }
const turning = t => row({ lead: mini(t.at.slice(0, 10), 'is-s'), title: t.title, sub: `${t.sky ? `${t.sky} on ${nice(t.at.slice(0, 10))}. ` : ''}${t.text}`, c: 'is-top' })
S.month = ({ v } = {}) => { const on = v ?? '2027-01-07'; return { day: 'thu', html: plan('Month', `
${range(G.month.title, 'The month before', 'The next month')}${monthGrid(on)}`, `
${chosen(on)}
${sec('Turning points', rows(G.month.turning.map(turning)), { end: link('Add a date', 'plus') })}
${sec('Goals this month', rows([goal('Finish the project outline', false), goal('Book the dentist', true)]), { end: ib('plus', 'Add a goal') })}`) } }

/* The year on one axis: the weeks on top, then every long period as a swell at its own place */
const dayNo = iso => Math.round(Date.parse(iso) / 864e5), Y0 = dayNo('2027-01-01T08:00Z'), Y1 = dayNo('2028-01-01T08:00Z'), NOW = dayNo('2027-01-07T20:00Z')
const MS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365]
function yearAxis(W, H, { today = true, labels = false } = {}) {
  const x = d => d / 365 * W, t = x(NOW - Y0)
  let s = [3, 6, 9].map(m => `<path d="M${x(MS[m]).toFixed(1)} ${labels ? 20 : 0}V${H}" stroke="var(--line)" stroke-width="1"/>`).join('')
  if (labels) s += MS.slice(0, 12).map((d, i) => `<text x="${x((d + MS[i + 1]) / 2).toFixed(1)}" y="12" text-anchor="middle" class="${i === 0 ? 'is-on' : ''}">${W > 520 ? MONTHS[i].slice(0, 3) : MONTHS[i][0]}</text>`).join('')
  if (today) s += `<path d="M${t.toFixed(1)} ${labels ? 20 : 0}V${H}" stroke="var(--text)" stroke-width="1.5"/>`
  return s
}
function yearCurve(weeks, W) {
  const H = 132, base = H - 1, top = 30, lv = weeks.map(w => w.level), lo = Math.min(...lv) - 7, hi = Math.max(...lv), id = 'y' + uid++
  const pts = weeks.map((w, i) => [Math.min(W, (i * 7 + 3.5) / 365 * W), top + (base - top) * (1 - (w.level - lo) / (hi - lo))]); pts.unshift([0, pts[0][1]]); pts.push([W, pts.at(-1)[1]])
  let p = `M${pts[0].map(v => v.toFixed(1)).join(' ')}`; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i - 1] ?? pts[i], b = pts[i], c = pts[i + 1], e = pts[i + 2] ?? c; p += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}` }
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".34"/><stop offset="1" stop-color="var(--accent)" stop-opacity=".06"/></linearGradient></defs>${yearAxis(W, H, { labels: true })}<path d="${p}V${base}H0Z" fill="url(#${id})"/><path d="${p}" fill="none" stroke="var(--accent)" stroke-width="2.250" stroke-linejoin="round"/><path d="M0 ${base + .250}H${W}" stroke="var(--edge)" stroke-width="1.500"/></svg>`
}
function swell(c, W) {
  const H = 38, base = H - 1, id = 's' + uid++, pts = c.curve.map(([d, v]) => [(d - Y0) / 365 * W, base - v * (H - 7)])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(''), crest = pts.map((p, i) => [p, c.curve[i][1]]).reduce((s, [p, v], i, a) => v < .02 && (a[i + 1]?.[1] ?? 0) < .02 ? s : `${s}${i && a[i - 1][1] >= .02 || i && v >= .02 && a[i - 1][1] < .02 && s.endsWith(`${a[i - 1][0][0].toFixed(1)} ${a[i - 1][0][1].toFixed(1)}`) ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`, ''), area = `${line}L${pts.at(-1)[0].toFixed(1)} ${base}L${pts[0][0].toFixed(1)} ${base}Z`, test = c.tone === 'test'
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><defs><pattern id="${id}" width="5.5" height="5.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V5.500" stroke="var(--accent)" stroke-width="2" /></pattern></defs>${yearAxis(W, H)}<path d="${area}" fill="${test ? `url(#${id})` : 'var(--fill)'}"/>${test ? `<path d="${crest}" fill="none" stroke="var(--accent)" stroke-width="1.750" stroke-linejoin="round"/>` : ''}<path d="M0 ${base + .250}H${W}" stroke="var(--edge)" stroke-width="1"/></svg>`
}
const cycle = (c, open) => `<details class="g-cyc"${open ? ' open' : ''}><summary><span class="g-row-t"><b>${c.title}</b><span>${c.when.replace(/^Now until/, 'Until')}</span></span>${ic('down', 'is-s g-chev')}</summary><div class="g-cyc-s" data-swell="${c.id}"></div><p class="g-voice is-s">${c.text}</p></details>`
S.year = () => ({ day: 'thu', html: plan('Year', `
<p class="g-voice g-lede">${G.year.line}</p>${range('2027', 'The year before', 'The next year')}<p class="g-sub">Every week of your year. Higher is easier.</p>
<div class="g-year" data-year></div><div class="g-legend g-legend-y"><span><i class="g-key"></i>Opening</span><span><i class="g-key is-hatch"></i>Testing</span><span><i class="g-key is-now"></i>Today</span></div>
${sec('Running now', `<div class="g-cycs">${G.year.running.map(c => cycle(c, true)).join('')}</div>`)}
${sec('Coming up', `<div class="g-cycs">${G.year.coming.map(c => cycle(c)).join('')}</div>`)}
${sec('Eclipses', rows([turning({ at: '2027-08-02T10:07Z', sky: 'Solar eclipse', title: 'Wait before a big decision', text: 'Keep your options open until you have the missing facts.' })]))}
${sec('Goals this year', rows([goal('Visit Grandmother twice', false, `${dots(1, 2)} 1 of 2 times`), goal('Pay off the car', false)]), { end: ib('plus', 'Add a goal') })}`, ''), after: app => {
  const draw = () => { const y = app.querySelector('[data-year]'); y.innerHTML = yearCurve(G.year.weeks, y.clientWidth); for (const e of app.querySelectorAll('[data-swell]')) e.innerHTML = swell([...G.year.running, ...G.year.coming].find(c => c.id === e.dataset.swell), e.clientWidth || y.clientWidth) }
  draw(); addEventListener('redraw', draw) } })

/* A life as a pad: thirteen chapters of seven years, this one on top */
const AGE = G.life.age, CH = G.life.chapter
const chapters = () => `<ol class="g-chaps" aria-label="Thirteen chapters of seven years">${Array.from({ length: 13 }, (_, i) => { const a = i * 7, at = AGE >= a && AGE < a + 7; return `<li class="${at ? 'is-on' : a + 7 <= AGE ? 'is-past' : ''}"${at ? ` style="--h:${Math.round((AGE - a + .5) / 7 * 100)}%"` : ''}><i></i><span>${i % 2 && !at ? '' : a}</span></li>` }).join('')}</ol>`
const stone = m => `<li class="is-${m.state}"><p class="g-sub">${m.when}</p><p class="g-strong">${m.title}</p><p class="g-voice is-s">${m.text}</p></li>`
S.life = () => { const past = G.life.milestones.filter(m => m.state === 'past'), ahead = G.life.milestones.filter(m => m.state !== 'past'); return { day: 'thu', html: plan('Life', `
<section class="g-leaf g-life"><div class="g-page"><div class="g-date"><b class="g-num">${AGE}</b><div class="g-date-t"><span class="g-date-w">${CH.title}</span><span>The chapter from ${CH.from} to ${CH.to}</span></div></div>${chapters()}<p class="g-say is-long">${CH.text}</p><div class="g-ask-in"><p class="g-strong">${CH.question}</p>${btn('Write an answer', 'is-white is-small')}</div></div></section>
${sec('Goals for this chapter', rows([goal('Buy a flat near the park', false), goal('Learn to swim properly', false)]), { end: ib('plus', 'Add a goal') })}`, `
${sec('Milestones', `<ol class="g-road">${past.map(stone).join('')}<li class="is-here"><p class="g-strong">You are here</p><p class="g-sub">January 2027</p></li>${ahead.map(stone).join('')}</ol>`, { c: 'is-first' })}`) } }

/* Find a good day */
const PURPOSE = ['Ask for something', 'Have a hard talk', 'Meet someone new', 'Sign something', 'Launch something', 'Travel', 'Time together', 'Start something', 'Finish something']
const pickRow = (d, text, i) => `<li class="g-pickrow">${mini(d.date)}<div><p class="g-strong">${d.when === 'today' ? 'Today' : `${d.weekday}, ${nice(d.date)}`}</p><p class="g-sub">${d.kind}, best ${d.window.when}</p><p class="g-voice is-s">${text}</p>${i ? '' : `<div class="g-btns">${btn('Plan it', 'is-small')}${btn('Add to calendar', 'is-quiet is-small', 'add')}</div>`}</div>${i ? chev : ''}</li>`
S.findday = () => ({ day: 'thu', html: S.week().html + sheet('Find a good day', `${form(
  group('What for?', `<div class="g-chips">${PURPOSE.map((t, i) => chip(t, i === 0)).join('')}</div>`),
  group('With whom? You can leave this out.', `<div class="g-chips">${['Dana', 'Minh', 'Alex'].map(t => chip(t)).join('')}${chip('Someone else', false, 'search')}</div>`),
  group('How soon?', seg(['2 weeks', 'A month', '3 months'], 'A month')))}
${sec('Your best three', `<ol class="g-rows">${[['It is easier to agree, and a big idea is welcome.', 0], ['Your whole day is strong. You already have a best hour for this.', 1], ['People say yes more easily, though the day itself is ordinary.', 2]].map(([t, i]) => pickRow(G.picks[i], t, i)).join('')}</ol>`)}`) })
S.adddate = () => ({ day: 'thu', html: S.month().html + sheet('A date to remember', `${form(
  field('What is it?', input('Memorial day for Grandfather')),
  group('Which calendar?', seg(['Western', 'Vietnamese lunar'], 'Vietnamese lunar')),
  `<div class="g-pair">${field('Day', input('10', '', 'inputmode="numeric"'))}${field('Lunar month', select('Tháng 12 (Chạp)'))}</div>`)}
<div class="g-note">${mini('2027-01-17')}<p><b>Sunday, 17 January 2027</b>GURU works out the Western date again every year, and shows it on Today two weeks before.</p></div>
<div class="g-rows">${row({ title: 'Belongs to', sub: 'Nobody yet', end: chev, tag: 'a' })}</div>`, btn('Save', 'is-wide')) })
