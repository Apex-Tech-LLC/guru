/* Everything around a meeting. Uses due() of people.js */
/* Ten seconds before the door opens. With several people the chips choose whose advice stands below */
const quote = t => `<blockquote class="g-quote">${t}</blockquote>`
function prepBody(m) {
  const b = m.blocks[0], f = b.face?.first, many = m.blocks.length > 1
  return `<p class="g-sub g-when">${m.day}, ${m.when}.${m.until ? ` Starts ${m.until}.` : ''}</p>
<div class="g-hour">${sw(m.hour.kind)}<p><b>${m.hour.label}</b>${m.hour.text}</p></div>
${many ? `<div class="g-chips g-whose" role="group" aria-label="Whose advice">${m.blocks.map(x => chip(x.face.first, x === b)).join('')}</div>` : ''}
${m.goal ? `<div class="g-aim"><p class="g-sub">You want</p><p class="g-voice">${m.goal}</p>${ib('edit', 'Change your goal')}</div>` : `<div class="g-field g-aimf"><label for="aim">What do you want from this?</label><input class="g-input" id="aim" placeholder="One clear thing"></div>`}
${sec(`Say this first${many ? ' to ' + f : ''}`, quote(b.openers[0]), { end: link('Try another', 'redo') })}
${doskip(b)}
${b.open.length || b.note ? sec(`Last time with ${f}`, `${b.open.length ? rows(b.open.map(due)) : ''}${b.note ? `<div class="g-notes"><p>${b.note.text}</p><p class="g-sub">${b.note.when}</p></div>` : ''}`) : ''}
<div class="g-rows g-rem">${row({ lead: ic('add'), title: 'Put it in my calendar', sub: 'With a reminder 30 minutes before', end: chev, tag: 'button' })}${row({ lead: ic('edit'), title: 'Change the meeting', sub: 'Time, people or place', end: chev, tag: 'button' })}</div>`
}
S.prep = () => ({ day: 'thu', html: S.today().html + sheet(G.next.title, prepBody(G.next)) })
S.prep2 = () => ({ day: 'thu', html: S.today().html + sheet(G.pricing.title, prepBody(G.pricing)) })
S.debrief = () => { const m = G.debrief; return { day: 'thu', html: S.today().html + sheet(`${m.title}${m.with ? ` with ${m.with}` : ''}`, `<p class="g-sub g-when">${m.when}.</p>${form(
  group('How did it go?', answers(['Well', 'Mixed', 'Hard'], ['best', 'even', 'careful'], 0)),
  field('Anything to remember?', area('Priya wants the new numbers as one table.')),
  group('Something to do next?', input('Send Priya the table', '', 'aria-label="Something to do next"') + `<div class="g-chips">${['Tomorrow', 'Monday', 'In a week'].map((t, i) => chip(t, i === 1)).join('')}${chip('Pick a date', false, 'plan')}</div>`, 'You see it again before your next meeting with Priya.'))}`, btn('Save', 'is-wide')) } }

/* One typed line becomes a meeting. Under it the curve of that day, the hour it falls in, and a better one when there is one */
const got = (icon, title, sub, end = ib('edit', 'Change')) => `<div class="g-got">${ic(icon)}<span class="g-row-t"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span>${end}</div>`
S.addmeeting = () => { const w = G.days['2027-01-08'].windows.find(w => w.a === 900); return { day: 'thu', html: S.today().html + sheet('Add a meeting', `${form(field('Say it the way you would write it to a friend', area('Budget review with Minh tomorrow 2:30pm for 30 min', '', 'is-voice is-two', 2)))}
<div class="g-gots">${got('note', 'Budget review')}${got('people', 'Minh Tran', 'Client, Lotus Foods')}${got('clock', 'Friday, 8 January, 2:30 to 3 pm')}${got('pin', 'Add a place', '', '')}</div>
<div class="g-slot"><div class="g-tide" data-tide="2027-01-08" data-slot="870-900" data-h="150"></div></div>
<div class="g-hour is-flat">${sw(G.budget.kind)}<p><b>${G.budget.label}</b>Better from ${w.when}. ${WORD[w.kind]} for ${w.title}.</p>${btn('Move to 3 pm', 'is-quiet is-small')}</div>`, btn('Save meeting', 'is-wide')) } }

/* A calendar file, before anything is saved */
const pickLine = (t, s, on = true, end = '') => row({ lead: check(t, on), title: t, sub: s, end })
S.importcal = () => ({ day: 'thu', html: S.today().html + sheet('From your calendar', `
<p class="g-sub">work-calendar.ics, the next 30 days. Nothing is saved until you press Save.</p>
${sec('New', rows([pickLine('Team planning', 'Monday, 11 January, 9 to 10 am, with Priya'), pickLine('Lotus Foods, second phase', 'Tuesday, 12 January, 2 to 3 pm, with Minh'), pickLine('Dentist', 'Thursday, 14 January, 8:30 to 9 am', false)]), { end: '<span class="g-sub">3</span>' })}
${sec('Changed', rows([pickLine('Investor update', 'Was 10:30 am, is now 11 am. Your notes stay.')]), { end: '<span class="g-sub">1</span>' })}
${sec('You both changed it', `<div class="g-choose"><p class="g-strong">Pricing call</p>${seg(['Keep mine, 4 pm', 'Take theirs, 5 pm'], 'Keep mine, 4 pm')}</div>`, { end: '<span class="g-sub">1</span>' })}
${fold('Left out: 4 all-day events', '')}`, btn('Save 3 meetings', 'is-wide')) })
