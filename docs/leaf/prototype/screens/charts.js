/* The wheel: names on the outer ring, your planets spread so no two touch, and only the lines that matter */
const ZODIAC = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
const SHORTP = { Sun: 'Sun', Moon: 'Mo', Mercury: 'Me', Venus: 'Ve', Mars: 'Ma', Jupiter: 'Ju', Saturn: 'Sa', Uranus: 'Ur', Neptune: 'Ne', Pluto: 'Pl' }
function wheel(chart, W = 350) {
  const c = W / 2, asc = chart.houses ? chart.houses[0] : 0, R = c - 1, r1 = R - 27, r2 = r1 - 52, r3 = r2 - 19, rp = r1 - 22
  const at = (r, lon) => { const a = (180 + lon - asc) * Math.PI / 180; return [c + r * Math.cos(a), c - r * Math.sin(a)] }, f = p => p.map(n => n.toFixed(1)).join(' ')
  const arc = (r, a, b) => { const mid = ((180 + (a + b) / 2 - asc) % 360 + 360) % 360, low = mid > 180; return low ? `M${f(at(r, a))}A${r} ${r} 0 0 0 ${f(at(r, b))}` : `M${f(at(r, b))}A${r} ${r} 0 0 1 ${f(at(r, a))}` }
  let s = `<svg class="g-wheel" viewBox="0 0 ${W} ${W}" role="img" aria-label="Your birth chart"><circle cx="${c}" cy="${c}" r="${R}" class="w-ring"/><circle cx="${c}" cy="${c}" r="${r1}" class="w-paper"/><circle cx="${c}" cy="${c}" r="${r2}" class="w-line"/><circle cx="${c}" cy="${c}" r="${r3}" class="w-line"/><defs>`
  ZODIAC.forEach((z, i) => { const mid = ((180 + i * 30 + 15 - asc) % 360 + 360) % 360, r = mid > 180 ? R - 9.5 : R - 18; s += `<path id="w${uid}-${i}" d="${arc(r, i * 30, i * 30 + 30)}"/>` })
  s += '</defs>'
  const own = new Set(chart.points.filter(p => ['Sun', 'Moon', 'Ascendant'].includes(p.name)).map(p => p.sign))
  ZODIAC.forEach((z, i) => { const A = i * 30, B = A + 30; if (own.has(z)) s += `<path d="M${f(at(r1, B))}A${r1} ${r1} 0 0 1 ${f(at(r1, A))}L${f(at(R, A))}A${R} ${R} 0 0 0 ${f(at(R, B))}Z" class="w-own"/>`; s += `<path d="M${f(at(r1, i * 30))}L${f(at(R, i * 30))}" class="w-div"/><text class="${own.has(z) ? 'is-own' : ''}"><textPath href="#w${uid}-${i}" startOffset="50%" text-anchor="middle">${z}</textPath></text>` })
  uid++
  if (chart.houses) chart.houses.forEach((h, i) => { const nx = chart.houses[(i + 1) % 12], mid = h + ((nx - h + 360) % 360) / 2; s += `<path d="M${f(at(r3, h))}L${f(at(r1, h))}" class="w-house${i === 0 ? ' is-rising' : i % 3 ? '' : ' is-angle'}"/><text class="w-n" x="${at((r2 + r3) / 2, mid)[0].toFixed(1)}" y="${(at((r2 + r3) / 2, mid)[1] + 4.4).toFixed(1)}" text-anchor="middle">${i + 1}</text>` })
  const ps = chart.points.filter(p => SHORTP[p.name]).map(p => ({ ...p, a: p.lon })).sort((x, y) => x.lon - y.lon), need = 2 * Math.asin(29 / 2 / rp) * 180 / Math.PI
  for (let k = 0; k < 400; k++) for (let i = 0; i < ps.length; i++) { const p = ps[i], q = ps[(i + 1) % ps.length], gap = ((q.a - p.a) % 360 + 360) % 360, real = gap > 180 ? gap - 360 : gap; if (real < need) { const push = (need - real) / 2 + .01; p.a -= push; q.a += push } }
  const EASY = [[60, 4], [120, 6]], HARD = [[90, 6], [180, 7]], big = ps.filter(p => !['Uranus', 'Neptune', 'Pluto'].includes(p.name))
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { if (!big.includes(ps[i]) && !big.includes(ps[j])) continue; const d = Math.abs(ps[i].lon - ps[j].lon), e = Math.min(d, 360 - d), hit = L => L.some(([x, o]) => Math.abs(e - x) <= o), k = hit(HARD) ? 'is-tense' : hit(EASY) ? 'is-easy' : ''
    if (k) s += `<path d="M${f(at(r3, ps[i].lon))}L${f(at(r3, ps[j].lon))}" class="w-asp ${k}"/>` }
  for (const p of ps) { const [x, y] = at(rp, p.a), sun = p.name === 'Sun' || p.name === 'Moon'; s += `<path d="M${f(at(r1, p.lon))}L${f(at(rp + 13.5, p.a))}" class="w-lead"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13.500" class="w-pt${sun ? ' is-big' : ''}"/><text class="w-p${sun ? ' is-big' : ''}" x="${x.toFixed(1)}" y="${(y + 4.400).toFixed(1)}" text-anchor="middle">${SHORTP[p.name]}</text>` }
  return s + '</svg>'
}
const houseOf = (lon, hs) => hs.findIndex((h, i) => { const w = (hs[(i + 1) % 12] - h + 360) % 360; return (lon - h + 360) % 360 < w }) + 1
const nth = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 >> 3 ^ 1 && n % 10) || 0] ?? 'th')
const MEANS = { Sun: 'What drives you', Moon: 'What calms you', Mercury: 'How you think and talk', Venus: 'What you like, and how you show it', Mars: 'How you go after things', Jupiter: 'Where things grow easily', Saturn: 'Where you take your time', Uranus: 'Where you do it your own way', Neptune: 'Where you dream', Pluto: 'Where you change completely' }
/* One sheet, four ways to read the same birth. The tabs stay, only the body changes */
const chartSheet = (tab, body) => ({ day: 'thu', html: S.me().html + sheet('Your chart', `${seg(['Western', 'Tử Vi', 'BaZi', 'Places'], tab)}${body}`) })
const lineKey = c => `<svg width="22" height="12" aria-hidden="true"><path d="M1 6H21" class="${c}"/></svg>`
S.chart = () => { const c = G.me.chart; return chartSheet('Western', `
<div class="g-wheel-b">${wheel(c)}</div><div class="g-legend">${legend([[lineKey('w-asp is-easy'), 'Works together'], [lineKey('w-asp is-tense'), 'Pulls apart'], [lineKey('w-house is-rising'), 'Rising']])}</div>
${sec('Read it', rows(c.points.filter(p => MEANS[p.name]).slice(0, 7).map(p => row({ title: `${p.name} in ${p.sign}`, sub: `${MEANS[p.name]}. ${nth(houseOf(p.lon, c.houses))} house`, end: chev, tag: 'a' }))))}`) }

/* Tử Vi: twelve squares in their old places around the year. Row and column by branch, counted from the rat */
const SPOT = { 5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4], 9: [2, 4], 10: [3, 4], 11: [4, 4], 0: [4, 3], 1: [4, 2], 2: [4, 1], 3: [3, 1], 4: [2, 1] }
const palace = p => `<li class="g-pal${p.own ? ' is-own' : ''}${p.later ? ' is-later' : ''}" style="grid-area:${SPOT[p.branch].join('/')}"><b>${p.title}</b>${p.stars.map(s => `<span>${s}</span>`).join('')}</li>`
const starWords = p => p.words.length ? cap(p.words.join(', ').replace(/, ([^,]*)$/, ', $1')) + '.' : null
S.tuvi = () => { const t = G.me.tuvi, opposite = p => t.find(q => q.branch === (p.branch + 6) % 12)
  return chartSheet('Tử Vi', `<p class="g-chart-in">The Vietnamese chart. Each square is a part of life, and the stars in it say how it tends to go.</p>
<ul class="g-palaces">${[...t].sort((a, b) => SPOT[a.branch].join() > SPOT[b.branch].join() ? 1 : -1).map(palace).join('')}<li class="g-pal-mid"><b>Canh Ngọ</b><span>Year of the Horse</span><span>18 tháng 2, hour of the Dragon</span></li></ul>
<div class="g-legend">${legend([['<i class="g-key"></i>', 'You'], ['<i class="g-key is-line"></i>', 'You, later in life']])}</div>
${sec('Read it', `<div class="g-rows">${t.map(p => self(p.title, starWords(p) ?? `Open. Read it with “${opposite(p).title}”, the square across from it.`, p.stars.length ? `${p.name}: ${p.stars.join(', ')}` : `${p.name}: no main star`)).join('')}</div>`)}`) }
S.tuvi0 = () => chartSheet('Tử Vi', `<div class="g-empty g-chart-no"><p class="g-voice">Tử Vi needs the hour you were born.</p><p>Nobody in the family remembers? Up to seven quick questions can narrow it down.</p>${btn('Find my time', '', 'star')}</div>`)

/* BaZi: two signs for the year, the month, the day and the hour. The upper one of the day is the person */
const EL = ['Wood', 'Wood', 'Fire', 'Fire', 'Earth', 'Earth', 'Metal', 'Metal', 'Water', 'Water'], ANIMAL = ['Rat', 'Buffalo', 'Tiger', 'Cat', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig']
const pillar = p => { const [stem, branch] = p.name.split(' '), me = p.label === 'Day'; return `<li class="g-pillar"><span>${p.label}</span><p class="${me ? 'is-own' : ''}"><b>${EL[p.stem]}</b><small>${stem}</small></p><p><b>${ANIMAL[p.branch]}</b><small>${branch}</small></p></li>` }
S.bazi = () => { const b = G.me.bazi
  return chartSheet('BaZi', `<p class="g-chart-in">Two signs each for the year, the month, the day and the hour you were born. The upper sign of the day is you.</p>
<ul class="g-pillars">${b.pillars.map(pillar).join('')}</ul><div class="g-legend">${legend([['<i class="g-key"></i>', 'You']])}</div>
<p class="g-voice g-foot2">You are Earth: steadiness, care and keeping promises. Most Earth, least Water. People and seasons with Water round you out.</p>
${sec('What you are made of', `<ul class="g-units">${Object.entries(b.counts).map(([k, n]) => `<li><span>${k}</span><i class="g-unit-b" aria-hidden="true">${'<i></i>'.repeat(n)}</i><b>${n}</b></li>`).join('')}</ul><p class="g-sub g-foot">Eight signs, counted by element.</p>`)}`) }

S.places = () => chartSheet('Places', `<p class="g-chart-in">The same birth, read from another city. It changes how people meet you and what work rewards.</p>
${form(field('Try a city', `<div class="g-find"><span>${ic('search')}</span>${input('Lisbon', 'Search a city')}</div>`))}
<div class="g-rows g-foot">${[['Lisbon, Portugal', 'People meet a more direct, lively you. Work rewards ideas, writing and knowing people.', 'Sagittarius Rising, Midheaven in Libra'], ['Los Angeles, where you live now', 'You come across as steady and practical. Work rewards ideas, writing and knowing people.', 'Virgo Rising, Midheaven in Gemini'], ['Hồ Chí Minh City, where you were born', 'You come across as steady and practical. Work rewards being reliable and building slowly.', 'Taurus Rising, Midheaven in Capricorn']].map(a => self(...a)).join('')}</div>`)
