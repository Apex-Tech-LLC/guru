/* The gate, the steps, and Find my chart. One question per screen, the leaf turns into yours as you type */
const prog = (n, of = 6) => `<div class="g-prog" role="progressbar" aria-valuenow="${n}" aria-valuemin="1" aria-valuemax="${of}" aria-label="Step ${n} of ${of}">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'is-on' : ''}"></i>`).join('')}</div>`
const stepLeaf = ({ key, n, date = '', say, before, after, more = '', back = true }) => `<section class="g-leaf g-step-l" data-day="${key}"><header class="g-bind">${back ? ib('left', 'Back') : ''}${prog(n)}</header><i class="g-torn" data-day="${before}"></i><div class="g-page">${date}<p class="g-say">${say}</p>${more}</div><i class="g-under is-1" data-day="${after}"></i></section>`
const stepBar = (n, skip = 'Skip') => `<header class="g-bind g-step-h">${ib('left', 'Back')}${prog(n)}${skip ? `<button class="g-skip">${skip}</button>` : '<span class="g-skip"></span>'}</header>`
const step = (day, top, body, foot) => ({ day, html: `<div class="g-step" data-day="${day}">${top}<main class="g-step-b">${body}</main><footer class="g-step-f">${foot}</footer></div>` })
const birthLeaf = { key: 'wed', before: 'tue', after: 'thu', date: dateOf(G.birthday) }

S.gate = () => { const d = G.days[G.today]
  return { day: 'thu', html: `<div class="g-gate-o"><section class="g-leaf g-gate"><header class="g-bind"><span class="g-word">GURU</span></header><i class="g-torn" data-day="wed"></i><div class="g-page">${dateOf(d)}
<p class="g-say">Every day has better and worse hours. GURU shows you yours.</p>
<div class="g-tide g-gate-c" data-tide="${G.today}" data-labels="0" data-h="fill" aria-hidden="true"></div>
<form class="g-gate-f"><div class="g-field"><label for="code">Invite code</label><input class="g-input" id="code" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="From your invitation"></div>${btn('Open GURU', 'is-white is-wide is-big')}<p>GURU is in a closed beta. What you enter stays on this phone.</p></form></div></section></div>` } }

const START = (name, d, m, y) => form(field('What should GURU call you?', input(name, 'Your first name', 'autocomplete="given-name"')), group('When were you born?', dateFields(d, m, y)))
S.w1 = ({ v } = {}) => v === 'blank'
  ? step('blank', stepLeaf({ key: 'blank', n: 1, say: 'Hello. Which day is yours?', before: 'wed', after: 'fri', back: false }), START('', '', 'Month', '') + `<div class="g-step-links">${link('I only know the lunar date', '')}${link('Restore a backup', '')}${link('Look around first', '')}</div>`, btn('Next', 'is-wide is-big').replace('<button', '<button disabled'))
  : step('wed', stepLeaf({ ...birthLeaf, n: 1, say: 'Nice to meet you, Sam.', back: false }), START('Sam', '14', 'March', '1990') + `<div class="g-step-links">${link('I only know the lunar date', '')}${link('My papers show another date', '')}</div>`, btn('Next', 'is-wide is-big'))
S.w2 = () => step('wed', stepBar(2), `<h1 class="g-ask-h">What time were you born?</h1><p class="g-sub">With the time, GURU can also read how people meet you and what calms you.</p>
${form(group('Do you know it?', seg(['Yes', 'Roughly', 'No idea'], 'Roughly')), group('Which part of the day?', `<div class="g-chips">${['Early morning', 'Morning', 'Midday', 'Afternoon', 'Evening', 'Night'].map((t, i) => chip(t, i === 1)).join('')}</div>`), group('Where were you born?', `<div class="g-place">${ic('pin')}<span class="g-row-t"><b>Hồ Chí Minh City</b><span>Vietnam</span></span>${ib('edit', 'Change the city')}</div>`))}
<div class="g-card g-offer"><p class="g-strong">GURU can narrow it down</p><p class="g-sub">Up to seven quick questions about how you are. It takes a minute.</p>${btn('Find my time', 'is-quiet is-small', 'star')}</div>`, btn('Next', 'is-wide is-big'))

/* What is left of the day after each answer */
const left24 = (parts, note) => `<figure class="g-left24"><div class="g-24">${parts.map(([a, b, k]) => `<i data-k="${k}" style="left:${(a / 14.4).toFixed(2)}%;width:${((b - a) / 14.4).toFixed(2)}%"></i>`).join('')}</div><div class="g-24-h"><span>12 am</span><span>6 am</span><span>12 pm</span><span>6 pm</span><span>12 am</span></div><figcaption>${note}</figcaption></figure>`
const pickOne = (t, on = false) => `<button class="g-pick1" aria-pressed="${on}">${t}</button>`
S.find = () => step('wed', `<section class="g-leaf g-step-l"><header class="g-bind">${ib('left', 'Back')}<span class="g-bind-t">Question 3 of 7 at most</span></header><i class="g-torn" data-day="tue"></i><div class="g-page"><p class="g-say is-q">What do people usually notice when they first meet you?</p></div><i class="g-under is-1" data-day="thu"></i></section>`, `
<div class="g-picks">${pickOne('You answer slowly, even when the people around you are talking fast.')}${pickOne('You ask about a book on the shelf, then a photo, then who took it.')}<button class="g-pick1 is-both">Both, or not sure</button></div>
${left24([[372, 505, 'top'], [505, 560, 'next'], [300, 372, 'next']], 'Most likely in the morning now.')}`, `<button class="g-link g-stop">Stop here, use my birthday only</button>`)
S.found = () => step('wed', stepLeaf({ ...birthLeaf, n: 2, date: '', say: 'You were most likely born between 7:10 and 8:50 am.' }), `
${left24([[430, 530, 'top'], [330, 430, 'next']], 'The next best guess is 5:30 to 7:10 am.')}
${sec('How sure is this?', `<p class="g-voice is-s">Fairly sure. Five of your six answers point the same way.</p><p class="g-sub g-foot">If you find your birth certificate later, change it in Me. Everything is worked out again.</p>`)}`, `${btn('Use this time', 'is-wide is-big')}<button class="g-link g-stop">Use my birthday only</button>`)
S.payoff = () => { const m = G.me, d = G.days[G.today]; return step('wed', stepLeaf({ ...birthLeaf, n: 3, say: m.line }), `<div class="g-note">${mini(G.today, 'is-s')}<p><b>Today is a ${d.kind.toLowerCase()} for you</b>${WORD[d.next.kind]} ${d.next.when}.</p></div>
<div class="g-rows g-foot">${m.rows.map(self).join('')}</div>`, btn('Next', 'is-wide is-big')) }
const dayToggle = (t, full, on) => `<button class="g-wday" aria-pressed="${on}" aria-label="${full}">${t}</button>`
S.w4 = () => step('wed', stepBar(4), `<h1 class="g-ask-h">Where are you now, and when are you up?</h1><p class="g-sub">Good hours depend on the place. GURU only shows the ones you can use.</p>
${form(group('City', `<div class="g-find"><span>${ic('search')}</span>${input('', 'Search a city', 'aria-label="City"')}</div><div class="g-chips">${['Los Angeles', 'Seattle', 'Las Vegas'].map((t, i) => chip(t, i === 0)).join('')}</div>`, 'From the clock on your phone. Pick one or search.'), `<div class="g-two">${field('You get up', input('7:00 am'))}${field('You go to bed', input('10:00 pm'))}</div>`,
  group('You work on', `<div class="g-week7">${[['M', 'Monday'], ['T', 'Tuesday'], ['W', 'Wednesday'], ['T', 'Thursday'], ['F', 'Friday'], ['S', 'Saturday'], ['S', 'Sunday']].map(([t, f], i) => dayToggle(t, f, i < 5)).join('')}</div>`), `<div class="g-two">${field('Work starts', input('9:00 am'))}${field('Work ends', input('5:00 pm'))}</div>`)}`, btn('Next', 'is-wide is-big'))
S.w5 = () => step('wed', stepBar(5), `<h1 class="g-ask-h">Who do you deal with most this week?</h1><p class="g-sub">GURU helps you get ready for them. Nobody is told.</p>${personForm('', '', 'Month')}`, `${btn('Add and go on', 'is-wide is-big')}<button class="g-link g-stop">Show me with sample people</button>`)
/* A browser without a server cannot wake a phone, a calendar can. Where GURU can send the note itself (variant push) it asks for that.
   The note says what the leaf of that day says. ?v=done: the file is out, and the page says how it gets into the calendar */
/* browser, push: GURU's own note instead of the calendar. Nobody can choose its hour, so none is asked for and none is named */
const OWN6 = { browser: 'One short note each morning. Your browser picks the time. Before 7 am it makes no sound.', push: 'One short note each morning, from your GURU server.' }
S.w6 = ({ v } = {}) => { const own = OWN6[v]
  if (v === 'done') return step('wed', stepBar(6, ''), `<h1 class="g-ask-h">Your mornings are in one file.</h1><p class="g-sub">Two steps bring them into your calendar.</p>${steps30('phone', true)}`, `${btn('Done', 'is-wide is-big')}<button class="g-link g-stop">Make the file again</button>`)
  return step('wed', stepBar(6), `<h1 class="g-ask-h">Want a note every morning?</h1><p class="g-sub">${own ?? 'GURU puts 30 mornings into your calendar, each with your best hour.'}</p>
${first30(G.tomorrow.date, !own)}
${own ? `<div class="g-rows">${row({ lead: ic('add'), title: 'Put it in my calendar instead', sub: '30 mornings, with your best hour each day', end: chev, tag: 'a' })}</div>` : form(`<div class="g-two">${field('What time?', input('7:00 am'))}</div>`)}`, `${btn(own ? 'Yes, every morning' : 'Put them in my calendar', 'is-wide is-big')}<button class="g-link g-stop">No thanks</button>`) }
/* Two sheets that open from step one. Both end in one real date */
S.lunarborn = () => { const t = S.w1({ v: 'blank' }); return { ...t, html: t.html + sheet('Your lunar birthday', `${form(
  `<div class="g-pair">${field('Day', input('18', '', 'inputmode="numeric"'))}${field('Lunar month', select('Tháng 2'))}</div>`, field('Lunar year', select('Canh Ngọ, 1990')))}
<div class="g-note">${mini('2027-01-13').replace('>13<', '>14<')}<p><b>Wednesday, 14 March 1990</b>This is the same day in the Western calendar.</p></div>`, btn('Use this date', 'is-wide')) } }
S.papers = () => { const t = S.w1(); return { ...t, html: t.html + sheet('Two birthdays', `<p>Many families have one date they celebrate and another one on the papers. GURU reads your chart from the real one.</p>${form(group('The day you were really born', dateFields('14', 'March', '1990')), group('The date on your papers', dateFields('1', 'January', '1990'), 'GURU keeps it beside the real one, so you can look it up when a form asks.'))}`, btn('Save both', 'is-wide')) } }
