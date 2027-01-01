/* The wheel: names on the outer ring, your planets spread so no two touch, and only the lines that matter.
   c = westernView(): points, rising, houses and links. Without a birth time there is no Rising and no houses, and Aries stands on the left */
const ZODIAC = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
const SHORTP = { Sun: 'Sun', Moon: 'Mo', Mercury: 'Me', Venus: 'Ve', Mars: 'Ma', Jupiter: 'Ju', Saturn: 'Sa', Uranus: 'Ur', Neptune: 'Ne', Pluto: 'Pl' }
function wheel(chart, W = Math.max(280, Math.min(448, innerWidth < 700 ? innerWidth - (innerWidth < 360 ? 32 : 40) : 448))) {
  const c = W / 2, asc = chart.rising ?? 0, R = c - 1, r1 = R - 27, r2 = r1 - 52, r3 = r2 - 19, rp = r1 - 22
  const at = (r, lon) => { const a = (180 + lon - asc) * Math.PI / 180; return [c + r * Math.cos(a), c - r * Math.sin(a)] }, f = p => p.map(n => n.toFixed(1)).join(' ')
  const arc = (r, a, b) => { const mid = ((180 + (a + b) / 2 - asc) % 360 + 360) % 360, low = mid > 180; return low ? `M${f(at(r, a))}A${r} ${r} 0 0 0 ${f(at(r, b))}` : `M${f(at(r, b))}A${r} ${r} 0 0 1 ${f(at(r, a))}` }
  let s = `<svg class="g-wheel${W < 320 ? ' is-narrow' : ''}" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}" role="img" aria-label="Your birth chart"><circle cx="${c}" cy="${c}" r="${R}" class="g-w-ring"/><circle cx="${c}" cy="${c}" r="${r1}" class="g-w-paper"/><circle cx="${c}" cy="${c}" r="${r2}" class="g-w-line"/><circle cx="${c}" cy="${c}" r="${r3}" class="g-w-line"/><defs>`
  ZODIAC.forEach((z, i) => { const mid = ((180 + i * 30 + 15 - asc) % 360 + 360) % 360, r = mid > 180 ? R - 9.5 : R - 18; s += `<path id="w${uid}-${i}" d="${arc(r, i * 30, i * 30 + 30)}"/>` })
  s += '</defs>'
  const own = new Set(chart.points.filter(p => p.mine).map(p => p.sign))
  ZODIAC.forEach((z, i) => { const A = i * 30, B = A + 30; if (own.has(z)) s += `<path d="M${f(at(r1, B))}A${r1} ${r1} 0 0 1 ${f(at(r1, A))}L${f(at(R, A))}A${R} ${R} 0 0 0 ${f(at(R, B))}Z" class="g-w-own"/>`; s += `<path d="M${f(at(r1, i * 30))}L${f(at(R, i * 30))}" class="g-w-div"/><text class="${own.has(z) ? 'is-own' : ''}"><textPath href="#w${uid}-${i}" startOffset="50%" text-anchor="middle">${z}</textPath></text>` })
  uid++
  if (chart.houses) chart.houses.forEach((h, i) => { const nx = chart.houses[(i + 1) % 12], mid = h + ((nx - h + 360) % 360) / 2; s += `<path d="M${f(at(r3, h))}L${f(at(r1, h))}" class="g-w-house${i === 0 ? ' is-rising' : i % 3 ? '' : ' is-angle'}"/><text class="g-w-n" x="${at((r2 + r3) / 2, mid)[0].toFixed(1)}" y="${(at((r2 + r3) / 2, mid)[1] + 4.4).toFixed(1)}" text-anchor="middle">${i + 1}</text>` })
  const ps = chart.points.filter(p => SHORTP[p.id]).map(p => ({ ...p, a: p.lon })).sort((x, y) => x.lon - y.lon), need = 2 * Math.asin(29 / 2 / rp) * 180 / Math.PI
  for (let k = 0; k < 400; k++) for (let i = 0; i < ps.length; i++) { const p = ps[i], q = ps[(i + 1) % ps.length], gap = ((q.a - p.a) % 360 + 360) % 360, real = gap > 180 ? gap - 360 : gap; if (real < need) { const push = (need - real) / 2 + .01; p.a -= push; q.a += push } }
  for (const l of chart.links) { const [m, n] = [l.a, l.b].map(id => at(r3, ps.find(p => p.id === id).lon)); s += `<path d="M${f(m)}L${f(n)}" class="g-w-asp is-${l.side}"/>` }
  for (const p of ps) { const [x, y] = at(rp, p.a), sun = p.id === 'Sun' || p.id === 'Moon'; s += `<path d="M${f(at(r1, p.lon))}L${f(at(rp + 13.5, p.a))}" class="g-w-lead"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13.500" class="g-w-pt${sun ? ' is-big' : ''}"/><text class="g-w-p${sun ? ' is-big' : ''}" x="${x.toFixed(1)}" y="${(y + 4.400).toFixed(1)}" text-anchor="middle">${SHORTP[p.id]}</text>` }
  return s + '</svg>'
}
/* One sheet, four ways to read the same birth. The tabs stay, only the body changes */
const chartSheet = (tab, body) => ({ day: 'thu', html: S.me().html + sheet('Your chart', `${seg(['Western', 'Tử Vi', 'BaZi', 'Places'], tab)}${body}`) })
const lineKey = c => `<svg width="22" height="12" aria-hidden="true"><path d="M1 6H21" class="${c}"/></svg>`
S.chart = () => { const c = G.me.western; return chartSheet('Western', `
<div class="g-wheel-b">${wheel(c)}</div><div class="g-legend">${legend([...(c.links.length ? [[lineKey('g-w-asp is-easy'), 'Works together'], [lineKey('g-w-asp is-hard'), 'Pulls apart']] : []), ...(c.rising === null ? [] : [[lineKey('g-w-house is-rising'), 'Rising']])])}</div>
${sec('Read it', `<div class="g-rows">${c.rows.map(self).join('')}</div>${fold('Three you share with people your age', `<p class="g-sub">${c.slow.note}</p><div class="g-rows">${c.slow.rows.map(self).join('')}</div>`)}`)}`) }

/* Tử Vi: twelve squares in their old places around the year. Row and column by branch, counted from the rat */
const SPOT = { 5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4], 9: [2, 4], 10: [3, 4], 11: [4, 4], 0: [4, 3], 1: [4, 2], 2: [4, 1], 3: [3, 1], 4: [2, 1] }
const palace = p => `<li class="g-pal-slot" style="--g-spot:${SPOT[p.branch].join('/')}"><button type="button" class="g-pal${p.own ? ' is-own' : ''}${p.later ? ' is-later' : ''}" aria-label="${p.title}: ${p.stars.length ? p.stars.join(', ') : 'no main star'}" aria-controls="palace-${p.branch}" onclick="const row=document.getElementById('palace-${p.branch}');row.focus({preventScroll:true});row.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})"><b>${p.title}</b>${p.stars.map(s => `<span>${s}</span>`).join('')}</button></li>`
S.tuvi = () => { const t = G.me.tuvi
  return chartSheet('Tử Vi', `<p class="g-chart-in">The Vietnamese chart. Each square is a part of life, and the stars in it say how it tends to go.</p>
<ul class="g-palaces">${t.palaces.map(palace).join('')}<li class="g-pal-mid"><b>${t.year}</b><span>Year of the ${t.animal}</span><span>${t.when}</span><small>${t.cuc}</small></li></ul>
<div class="g-legend">${legend([['<i class="g-key"></i>', 'You'], ['<i class="g-key is-line"></i>', 'You, later in life']])}</div>
${sec('Read it', `<div class="g-rows">${t.rows.map(r => `<div id="${r.id}" class="g-chart-row" tabindex="-1">${self(r)}</div>`).join('')}</div>`)}`) }
S.tuvi0 = () => chartSheet('Tử Vi', `<div class="g-empty g-chart-no"><p class="g-voice">Tử Vi needs the hour you were born.</p><p>Nobody in the family remembers? Up to seven quick questions can narrow it down.</p>${btn('Find my time', '', 'star')}</div>`)

/* BaZi: two signs for the year, the month, the day and the hour. The upper one of the day is the person */
const pillar = p => `<li class="g-pillar"><span>${p.title}</span><p class="${p.mine ? 'is-own' : ''}"><b>${p.element}</b><small>${p.stem}</small></p><p><b>${p.animal}</b><small>${p.branch}</small></p></li>`
S.bazi = () => { const b = G.me.bazi
  return chartSheet('BaZi', `<p class="g-chart-in">Two signs each for the year, the month, the day and the hour you were born. The upper sign of the day is you.</p>
<ul class="g-pillars">${b.pillars.map(pillar).join('')}</ul><div class="g-legend">${legend([['<i class="g-key"></i>', 'You']])}</div>
<p class="g-voice g-foot2">${b.text}</p>
${sec('What you are made of', `<ul class="g-units">${b.units.map(u => `<li><span>${u.element}</span><i class="g-unit-b" aria-hidden="true">${'<i></i>'.repeat(u.count)}</i><b>${u.count}</b></li>`).join('')}</ul><p class="g-sub g-foot">Eight signs, counted by element.</p>`)}`) }

/* The city you try stands first */
S.places = () => chartSheet('Places', `<p class="g-chart-in">The same birth, read from another city. It changes how people meet you and what work rewards.</p>
${form(field('Try a city', `<div class="g-find"><span>${ic('search')}</span>${input('Lisbon', 'Search a city')}</div>`))}
<div class="g-rows g-foot">${G.me.places.map(self).join('')}</div>`)
