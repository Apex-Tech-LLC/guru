/* Me: whether GURU is right, your chart in plain words, then everything that can be set */
const RATE = { spot_on: 3, mixed: 2, off: 1 }
const record = r => `<div class="g-record">${r.days.slice(0, 7).map(d => `<span aria-hidden="true">${d.weekday}</span>`).join('')}${r.days.map(d => `<button class="g-rate" aria-label="${d.label}">${ring(RATE[d.rating] ?? 0)}<b>${d.numeral}</b></button>`).join('')}</div>
<div class="g-legend">${legend([[ring(3), 'Spot on'], [ring(2), 'Partly'], [ring(1), 'Not really'], [ring(0), 'Not rated']])}</div>`
/* One reading about you: what it is about, the reading, and where it comes from */
const self = r => `<div class="g-trait"><p class="g-strong">${r.title}</p><p class="g-voice is-s">${r.text}</p><p class="g-sub">${r.source}</p></div>`
/* What a line is about stands in front of it: the kind of hour, the person, or a strong day */
const worked = l => `<div class="g-worked">${l.kind ? sw(l.kind) : l.personId ? mark(G.people.find(p => p.id === l.personId), 'is-s') : cell(4, 'is-key')}<p class="g-voice is-s">${l.text}</p></div>`
const opens = (title, sub = '') => row({ title, sub, end: chev, tag: 'a' })
const sets = (title, on, sub = '') => row({ title, sub, end: toggle(title, on) })
const meHead = m => `<header class="g-id g-full"><span class="g-mini is-l" data-day="${m.key}" aria-hidden="true">${m.numeral}</span><div><h1 class="g-title">${G.name}</h1><p class="g-sub">${m.born}</p></div>${ib('edit', 'Edit your birth details', 'is-wash')}</header>`
S.me = ({ v } = {}) => { const m = G.me; return { day: 'thu', html: shell('Me', `<div class="g-bar g-bar-e"></div><div class="g-view is-two g-me">${meHead(m)}
<div class="g-a">${sec('Is GURU right about you?', `<p class="g-voice">${G.record.line}</p>${record(G.record)}${G.record.learned ? `<p class="g-sub g-learned">${G.record.learned}</p>` : ''}`)}
${sec('What has worked', `<div class="g-rows">${G.recap.lines.map(worked).join('')}</div>`)}
${sec('Your chart', `<div class="g-rows">${m.rows.map(self).join('')}</div><div class="g-btns g-foot">${btn('Show the chart', 'is-quiet is-small', 'goal')}</div>`)}</div>
<div class="g-b">${sec('Mornings and calendar', rows([...(v === 'push' ? [sets('A note every morning', true, 'From your GURU server, on this phone')] : []), opens('Put the next 30 days in my calendar', 'A note every morning, meetings, birthdays'), opens('“Add to calendar” opens', 'Google Calendar'), opens('Import a calendar', 'From a file')]))}
${sec('What you wrote down', rows([opens('Your notes and reminders', '2 to do'), opens('Dates to remember', '3 dates, 1 of them lunar')]))}
${sec('Settings', rows([...(v ? [] : [opens('Put GURU on your home screen', 'It opens like an app')]), opens('Where you are now', 'Los Angeles'), opens('Hours you are up', '7 am to 10 pm'), opens('Work', 'Monday to Friday, 9 am to 5 pm'), opens('Light or dark', 'Like my phone'), opens('Clock', 'Like my phone'), sets('Vietnamese lunar calendar', true), sets('Show astrology terms', false)]))}
${sec('Your data', `${v === 'safari' ? `<div class="g-note is-do">${ic('home')}<p><b>Put GURU on your home screen</b>Safari deletes what is saved here when you stay away for seven days.</p>${btn('Show me how', 'is-small')}</div>` : ''}<p>Everything stays on this phone. Clearing the browser deletes it, so keep a backup.</p><div class="g-btns g-foot">${btn('Save a backup', '', 'save')}${btn('Restore', 'is-quiet', 'open')}</div><p class="g-sub g-foot">Last backup 3 January. 11 changes since then.</p><div class="g-foot">${rows([sets('Sample people', false, 'Six made-up people to look around with'), `<button class="g-row g-danger">${ic('trash')}<span class="g-row-t"><b>Delete everything</b></span></button>`])}</div>`)}
${sec('', fold('Advanced', rows([opens('AI answers', 'Off. Ask works without it'), opens('Your own GURU server', 'Not connected')])) + fold('About GURU', `<p class="g-sub">Version 2.0. GURU uses astrology to plan time and to think about people. It does not predict events.</p>`), { c: 'g-last-s' })}</div></div>`) } }

/* ---- Your own notes and reminders ---- */
/* Everything that is still to do, yours and about people, then the notes that are about nobody. ?v=empty: nothing yet */
S.mine = ({ v } = {}) => ({ day: 'thu', html: S.me().html + sheet('Notes and reminders', v === 'empty' ? `<p class="g-voice">Nothing here yet.</p><p class="g-sub">Write down what you want to keep, or tell Ask: “Remind me to call the bank tomorrow”.</p>`
  : `${sec('To do', rows([todoRow('Send the revised dates', 'Dana, since 5 January'), todoRow('Call the bank', 'Tomorrow at 10 am'), todoRow('Choose a day for lunch', 'Mom, on Sunday'), todoRow('Buy rice paper', 'No day')]), { c: 'is-first' })}
${sec('Notes', `<div class="g-rows"><button class="g-notes"><span>The plumber said to wait with the paint until the wall is dry.</span><span class="g-sub">4 January</span></button></div><p class="g-sub g-foot">Notes about people stand on their page.</p>`)}
${fold('Done', '')}`, `<div class="g-btns is-fill">${btn('Add a note', 'is-quiet')}${btn('Add a reminder')}</div>`) })
const pickWho = (...first) => `<div class="g-chips">${first.map((t, i) => chip(t, i === 0)).join('')}${chip('Someone else', false, 'search')}</div>`
/* The hour shows only once a day is chosen. GURU says what it can do and what only the calendar can */
S.reminder = () => ({ day: 'thu', html: S.today().html + sheet('A reminder', form(
  field('What needs doing?', input('Call the bank')),
  group('When?', `<div class="g-chips">${['Today', 'Tomorrow', 'Monday', 'In a week'].map((t, i) => chip(t, i === 1)).join('')}${chip('Pick a date', false, 'plan')}${chip('No date')}</div>`),
  `<div><div class="g-two">${field('At what time?', input('10:00 am'))}</div><p class="g-hint">You see it on Today from that day on. GURU cannot ring, but your calendar can.</p><div class="g-rows">${sets('Put it in my calendar too', false)}</div></div>`,
  group('Who is it for?', pickWho('Just me', 'Dana', 'Minh'))), btn('Save', 'is-wide')) })
S.ownnote = () => ({ day: 'thu', html: S.me().html + sheet('A note', form(field('Note', area('The plumber said to wait with the paint until the wall is dry.', '', 'is-voice', 5)), group('Keep it with', pickWho('My notes', 'Dana', 'Minh'))), btn('Save', 'is-wide')) })
