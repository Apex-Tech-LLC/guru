/* Today: afternoon, evening, another day, without a birthday, and the two sheets that open from it.
   G holds what src/reading says about Sam's day, under the same names the app uses */
const footOf = d => d.foot && { k: d.foot.window.kind, time: d.foot.title, text: d.foot.text, add: true }
const upcoming = (m, order) => sec('Next up', `<div class="g-card g-up"><div class="g-up-top"><div><p class="g-sub">${cap(m.until)}</p><p class="g-h">${m.title}</p><p>${m.when}</p></div>${m.blocks[0].face ? mark(m.blocks[0].face) : ''}</div>
${kindtag(m.hour.kind, m.hour.label)}<p class="g-voice is-s">${m.hour.text}</p>${btn('Open prep', 'is-wide')}</div>`, { order, end: ib('plus', 'Add a meeting') })
const hourRow = w => row({ lead: sw(w.kind), title: w.when, sub: w.kind === 'careful' ? `Careful. ${w.title}` : `${WORD[w.kind]} for ${w.title}`, end: w.kind === 'careful' ? '' : ib('add', 'Add to calendar') })
const reach = (p, order) => sec('Someone to reach', `<div class="g-reach">${row({ lead: mark(p), title: p.name, sub: p.line, end: chev, tag: 'a' })}${p.note ? `<p class="g-voice is-s">${p.note}</p>` : ''}<div class="g-btns">${btn('Write to ' + p.first, 'is-quiet is-small', 'text')}<button class="g-link">Not now</button></div></div>`, { order })
const went = (m, order) => sec('How did it go?', `<p class="g-row-t g-under-h"><b>${m.title}</b><span>${m.when}${m.with ? `, with ${m.with}` : ''}</span></p>${answers(['Well', 'Mixed', 'Hard'], ['best', 'even', 'careful'])}`, { order })
const matched = (when, order, r, on = -1) => sec(`Did ${when} match?`, answers(['Spot on', 'Partly', 'Not really'], [3, 2, 1], on) + (on < 0 ? '' : `<p class="g-sub g-after">${r.line} ${link('Add a note', '')}</p>`), { order })
/* What is due today or late, and what was ticked today. A reminder of your own has no name under it */
const todoRow = (text, sub = '') => row({ lead: check(text), title: text, sub })
const todo = list => sec('To do today', rows(list), { order: 2, end: ib('plus', 'Add a reminder') })
const OPEN = () => [todoRow(G.dana.open[0].text, 'Dana, since 5 January')]
const goalRow = g => goal(g.title, g.done, g.times ? `${dots(g.times.done, g.times.of)} ${g.times.text}` : '')
const goalsOf = (title, span, { order = '', c = '' } = {}) => sec(title, rows(G.goals[span].map(goalRow)), { order, c, end: ib('plus', 'Add a goal') })
const dateRow = d => row({ lead: mini(d.date, 'is-s'), title: d.title, sub: d.sub, ...(d.personId ? { end: chev, tag: 'a' } : {}) })
const tomorrowRow = t => row({ lead: mini(t.date, 'is-s'), title: 'Tomorrow', sub: t.sub, end: chev, tag: 'a' })
/* Under a heading that names the day a meeting says only its time */
const meetingRow = m => row({ lead: m.faces[0] ? mark(m.faces[0]) : ic('clock'), title: m.title, sub: m.time + (m.with ? `, with ${m.with}` : ''), end: chev, tag: 'a' })
const page = (d, leafOpts, rest, order = 3) => shell('Today', `<div class="g-day"><div class="g-left">${leaf(d, { foot: footOf(d), ...leafOpts })}${doskip(d, order)}</div><div class="g-view">${rest}</div></div>`)

S.today = ({ v } = {}) => {
  const d = G.days[G.today]
  return { day: d.key, v, html: page(d, { now: 848 }, `
${upcoming(G.next, 1)}
${went(G.debrief, 2)}
${todo(OPEN())}
${sec('Hours left today', rows([...d.windows.filter(w => w.state !== 'past').map(hourRow), tomorrowRow(G.tomorrow)]), { c: 'g-hours', order: 4, end: link('Why these', '') })}
${reach(G.reach, 5)}
${goalsOf('Goals this week', 'week', { order: 6 })}
${sec('Dates', rows(G.dates.map(dateRow)), { order: 7 })}`) }
}
/* After the last good hour: the day is rated first, the leaf looks at tomorrow */
S.evening = () => {
  const d = G.eve
  return { day: d.key, html: page(d, { now: 1212 }, `
${matched('today', 1, G.rated, 0)}
${went(G.debriefEve, 2)}
${todo(OPEN())}
${sec('Tomorrow', `<p class="g-voice is-s g-under-h">${G.tomorrow.line}</p>${rows([tomorrowRow(G.tomorrow), ...G.friday.map(meetingRow)])}`, { order: 3, end: ib('plus', 'Add a meeting') })}
${goalsOf('Goals this week', 'week', { order: 5 })}
${reach(G.reach, 6)}`, 7) }
}
/* A day that is not today: its own ink, its name on the binding, no "now" */
S.other = () => {
  const d = G.days['2027-01-11']
  return { day: d.key, html: page(d, { title: d.weekday }, `
${sec('That day', rows([...G.monday.map(meetingRow), row({ lead: ib('plus', 'Add a meeting', 'is-wash'), title: 'Add a meeting' })]), { order: 1 })}
${sec('Hours', rows(d.windows.map(hourRow)), { c: 'g-hours', order: 4, end: link('Why these', '') })}`) }
}
/* Nobody has to give a birthday to open the app */
S.blank = () => {
  const d = G.blank
  return { day: d.key, html: shell('Today', `<div class="g-day"><div class="g-left"><section class="g-leaf" data-day="${d.key}"><header class="g-bind"><h1>Today</h1>${ib('left', 'The day before')}${ib('right', 'The next day')}${ib('share', 'Share this day')}</header><i class="g-torn" data-day="wed"></i>
<div class="g-page">${dateOf(d)}
<p class="g-say">${d.say}</p><div class="g-ask-in">${btn('Add your birthday', 'is-white is-wide')}<p>Then the hours, the people and the plans here are about you.</p></div></div>
<i class="g-under is-1" data-day="fri"></i><i class="g-under" data-day="sat"></i></section></div><div class="g-view">
${sec('What you can do already', rows([row({ lead: ic('people'), title: 'Add someone you deal with this week', sub: 'Name and role are enough', end: chev, tag: 'a' }), row({ lead: ic('clock'), title: 'Add a meeting', sub: 'Type it the way you would say it', end: chev, tag: 'a' }), row({ lead: ic('star'), title: 'Look around with sample people', sub: 'One tap removes them again', end: chev, tag: 'a' })]), { order: 1 })}</div></div>`) }
}
/* The date alone, for leaves that say nothing about the day: no birthday yet, the gate */
const dateOf = d => `<div class="g-date"><b class="g-num">${d.numeral}</b><div class="g-date-t"><span class="g-date-w">${d.weekday}</span><span>${d.month}</span><span class="g-date-l">${moon(d.moon, 7)}${d.lunar}</span></div></div>`
/* Why these hours: one comparison, the reasons as bars, the hours, and one honest sentence */
const bars = rs => { const up = Math.max(0, ...rs.map(r => r.value)), down = Math.max(0, ...rs.map(r => -r.value)), all = up + down || 1
  return `<ul class="g-bars" style="--mid:${(down / all * 100).toFixed(1)}%">${rs.map(r => `<li class="${r.value < 0 ? 'is-down' : ''}"><span>${r.text}</span><i style="--n:${Math.max(2.5, Math.abs(r.value) / all * 100).toFixed(1)}%"></i></li>`).join('')}</ul>` }
/* Sixty days around this one, each as high as its level */
const strip60 = (around, today) => `<div class="g-strip60" aria-hidden="true">${around.map(d => `<i class="${d.date === today ? 'is-on' : ''}" style="height:${Math.max(6, d.level)}%"></i>`).join('')}</div>`
S.why = () => ({ day: 'thu', html: S.today().html + sheet('Why this day', `
<p class="g-voice">${G.why.compared}.</p>${strip60(G.why.around, G.today)}<p class="g-sub g-axis3"><span>December</span><span>Today</span><span>February</span></p>
${sec('What makes the day', `<div class="g-legend">${legend([['<i class="g-key"></i>', 'Helps'], ['<i class="g-key is-hatch"></i>', 'Slows you down']])}</div>${bars(G.why.day)}`)}
${sec('What makes the hours', rows(G.why.hours.map(h => row({ lead: sw(h.kind), title: h.when, sub: h.text }))))}
<p class="g-sub" style="margin-top:1.5rem">This is a timing tradition, not a forecast of events. Your check-ins change how much each part counts.</p>`) })
/* Linh has a phone number and no email, so there is no Email button */
S.reach = () => { const p = G.reach; return { day: 'thu', html: S.today().html + sheet(`Write to ${p.first}`, `
<div class="g-who">${mark(p)}<p>${p.line}${p.note ? ` You wrote: “${p.note}”` : ''}</p></div>
${form(field('Message', area(p.messages[0], '', 'is-voice', 4)))}
<div class="g-btns is-between">${link('Try another', 'redo')}${link('Copy', 'copy')}</div>
<div class="g-sends">${[['text', 'Text'], ['share', 'Other app']].map(([i, t]) => `<button class="g-send">${ic(i)}${t}</button>`).join('')}</div>`, `${btn('I sent it', 'is-wide')}<p class="g-sub g-mid">Then GURU counts from today again.</p>`) } }
