/* Today: afternoon, evening, another day, without a birthday, and the two sheets that open from it */
const upcoming = (m, order) => sec('Next up', `<div class="g-card g-up"><div class="g-up-top"><div><p class="g-sub">${m.until.replace(/^in/, 'In')}</p><p class="g-h">${m.title}</p><p>${m.when}</p></div>${mark(m.people[0])}</div>
${kindtag(m.hour.kind, m.hour.label)}<p class="g-voice is-s">${m.hour.text}</p>${btn('Open prep', 'is-wide')}</div>`, { order })
const hourRow = w => row({ lead: sw(w.kind), title: w.when, sub: w.kind === 'careful' ? `Careful. ${w.title}` : `${WORD[w.kind]} for ${w.title}`, end: w.kind === 'careful' ? '' : ib('add', 'Add to calendar') })
const reach = (p, order) => sec('Someone to reach', `<div class="g-reach">${row({ lead: mark(p), title: p.name, sub: p.line, end: chev, tag: 'a' })}<p class="g-voice is-s">${p.note}</p><div class="g-btns">${btn('Write to ' + p.first, 'is-quiet is-small', 'text')}<button class="g-link">Not now</button></div></div>`, { order })
const LINH = { ...G.linh, line: '35 days since you talked', note: 'Moving flats next month. You offered to help.' }
const went = (m, order) => sec('How did it go?', `<p class="g-sub g-under-h">${m}</p>${answers(['Well', 'Mixed', 'Hard'], ['best', 'even', 'careful'])}`, { order })
const matched = (when, order, on = -1) => sec(`Did ${when} match?`, answers(['Spot on', 'Partly', 'Not really'], [3, 2, 1], on) + (on < 0 ? '' : `<p class="g-sub g-after">${G.record.line} ${link('Add a note', '')}</p>`), { order })
const goals = (order, c = '') => sec('Goals this week', rows([goal('Walk after lunch', false, `${dots(2, 3)} 2 of 3 times`), goal('Finish the project outline', false)]), { order, c, end: ib('plus', 'Add a goal') })
const steady = d => `${d.kind}. Best ${d.windows.find(w => w.kind === 'best')?.when.replace(/ (am|pm)$/, '&nbsp;$1') ?? ''}`
const tomorrowRow = d => { const t = G.days[addDays(d.date, 1)]; return row({ lead: mini(t.date, 'is-s'), title: 'Tomorrow', sub: steady(t), end: chev, tag: 'a' }) }
const page = (d, leafOpts, rest, order = 3) => shell('Today', `<div class="g-day"><div class="g-left">${leaf(d, leafOpts)}${doskip(d, order)}</div><div class="g-view">${rest}</div></div>`)

S.today = ({ v } = {}) => {
  const d = G.days[G.today], now = 848
  return { day: d.key, v, html: page(d, { now }, `
${upcoming(G.next, 1)}
${went('Data review with Priya, yesterday', 2)}
${sec('Hours left today', rows([...d.windows.filter(w => w.b > now).map(hourRow), tomorrowRow(d)]), { c: 'g-hours', order: 4, end: link('Why these', '') })}
${reach(LINH, 5)}
${goals(6)}
${sec('Dates', rows([row({ lead: mini('2027-01-08', 'is-s'), title: "Dana's birthday", sub: 'Tomorrow' }), row({ lead: mini('2027-01-17', 'is-s'), title: 'Memorial day for Grandfather', sub: '17 January, 10 tháng 12' })]), { order: 7 })}`) }
}
/* After the last good hour: the day is rated first, the leaf looks at tomorrow */
S.evening = () => {
  const d = G.eve, t = G.days[addDays(d.date, 1)], b = t.windows.find(w => w.kind === 'best')
  return { day: d.key, html: page(d, { now: 1212, foot: { k: 'best', time: 'Tomorrow', text: `Best ${b.when.replace(/ (am|pm)$/, '&nbsp;$1')} for ${b.title}`, add: true } }, `
${matched('today', 1, 0)}
${went('One to one with Dana, 3 pm', 2)}
${sec('Tomorrow', `<p class="g-voice is-s g-under-h">${G.tomorrow[t.quality ?? 'steady'][1].text}</p>` + rows([tomorrowRow(d), row({ lead: mark(G.pricing.people[0], 'is-s'), title: 'Pricing call', sub: '4 to 4:45 pm, with Minh and Priya', end: chev, tag: 'a' })]), { order: 3 })}
${goals(5)}
${reach(LINH, 6)}`, 7) }
}
/* A day that is not today: its own ink, its name on the binding, no "now" */
S.other = () => {
  const d = G.days['2027-01-11'], b = d.windows.find(w => w.kind === 'best')
  return { day: d.key, html: page(d, { title: 'Monday', foot: { k: 'best', time: b.when, text: `Best for ${b.title}`, add: true } }, `
${sec('That day', rows([row({ lead: mark(G.people[2]), title: 'Investor update', sub: '10:30 to 11:30 am, with Alex', end: chev, tag: 'a' }), row({ lead: ib('plus', 'Add a meeting', 'is-wash'), title: 'Add a meeting' })]), { order: 1 })}
${sec('Hours', rows(d.windows.map(hourRow)), { c: 'g-hours', order: 4, end: link('Why these', '') })}`) }
}
/* Nobody has to give a birthday to open the app */
S.blank = () => {
  const d = G.days[G.today]
  return { day: d.key, html: shell('Today', `<div class="g-day"><div class="g-left"><section class="g-leaf" data-day="${d.key}"><header class="g-bind"><h1>Today</h1>${ib('left', 'The day before')}${ib('right', 'The next day')}${ib('share', 'Share this day')}</header><i class="g-torn" data-day="wed"></i>
<div class="g-page"><div class="g-date"><b class="g-num">7</b><div class="g-date-t"><span class="g-date-w">Thursday</span><span>January 2027</span><span class="g-date-l">${moon(d.moon, 7)}${d.lunar}</span></div></div>
<p class="g-say">A day for teaching and learning. Ask someone older how they chose.</p><div class="g-ask-in">${btn('Add your birthday', 'is-white is-wide')}<p>Then the hours, the people and the plans here are about you.</p></div></div>
<i class="g-under is-1" data-day="fri"></i><i class="g-under" data-day="sat"></i></section></div><div class="g-view">
${sec('What you can do already', rows([row({ lead: ic('people'), title: 'Add someone you deal with this week', sub: 'Name and role are enough', end: chev, tag: 'a' }), row({ lead: ic('clock'), title: 'Add a meeting', sub: 'Type it the way you would say it', end: chev, tag: 'a' }), row({ lead: ic('star'), title: 'Look around with sample people', sub: 'One tap removes them again', end: chev, tag: 'a' })]), { order: 1 })}</div></div>`) }
}
/* Why these hours: one comparison, the reasons as bars, the hours, and one honest sentence */
const bars = rs => { const up = Math.max(0, ...rs.map(r => r.value)), down = Math.max(0, ...rs.map(r => -r.value)), all = up + down || 1
  return `<ul class="g-bars" style="--mid:${(down / all * 100).toFixed(1)}%">${rs.map(r => `<li class="${r.value < 0 ? 'is-down' : ''}"><span>${r.text}</span><i style="--n:${Math.max(2.5, Math.abs(r.value) / all * 100).toFixed(1)}%"></i></li>`).join('')}</ul>` }
/* Sixty days around this one, each as high as its level */
const strip60 = (around, today) => `<div class="g-strip60" aria-hidden="true">${around.map(d => `<i class="${d.date === today ? 'is-on' : ''}" style="height:${Math.max(6, d.level)}%"></i>`).join('')}</div>`
S.why = () => {
  const under = S.today()
  return { day: 'thu', html: under.html + sheet('Why this day', `
<p class="g-voice">Stronger than 51 of the 60 days around it.</p>${strip60(G.why.around, G.today)}<p class="g-sub g-axis3"><span>December</span><span>Today</span><span>February</span></p>
${sec('What makes the day', `<div class="g-legend">${legend([['<i class="g-key"></i>', 'Helps'], ['<i class="g-key is-hatch"></i>', 'Slows you down']])}</div>${bars(G.why.day)}`)}
${sec('What makes the hours', rows(G.why.hours.map(h => row({ lead: sw(h.kind), title: h.when, sub: h.text }))))}
<p class="g-sub" style="margin-top:1.5rem">This is a timing tradition, not a forecast of events. Your check-ins change how much each part counts.</p>`) }
}
S.reach = () => ({ day: 'thu', html: S.today().html + sheet('Write to Linh', `
<div class="g-who">${mark(LINH)}<p>35 days since you talked. Linh is moving flats next month, and you offered to help.</p></div>
${form(field('Message', area('Hi Linh, you came to mind today. How is the move going? I still have Saturday free if you want help with boxes.', '', 'is-voice', 4)))}
<div class="g-btns is-between">${link('Try another', 'redo')}${link('Copy', 'copy')}</div>
<div class="g-sends">${[['text', 'Text'], ['mail', 'Email'], ['share', 'Other app']].map(([i, t]) => `<button class="g-send">${ic(i)}${t}</button>`).join('')}</div>`, `${btn('I sent it', 'is-wide')}<p class="g-sub g-mid">Then GURU counts from today again.</p>`) })
