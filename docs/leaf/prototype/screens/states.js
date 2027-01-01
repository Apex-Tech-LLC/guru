/* The states nobody plans for, and the small sheets: recovery, installing, sharing, backup, goals, looking back */

/* ---- The app itself: shown in place of a screen ---- */
/* Grey paper, the word GURU, one sentence on what happened, one on what is safe, then what to do */
const halt = (say, body, foot) => step('blank', `<section class="g-leaf g-step-l g-halt" data-day="blank"><header class="g-bind"><span class="g-word">GURU</span></header><i class="g-torn" data-day="blank"></i><div class="g-page"><p class="g-say">${say}</p></div><i class="g-under is-1" data-day="blank"></i></section>`, body, foot)
S.unread = () => halt('GURU could not read what was saved here.', `<p class="g-voice is-s">Nothing is deleted. Save the file first. Then restore a backup, or start fresh.</p>${fold('What GURU found', `<p class="g-sub">The saved file ends in the middle of a word. This can happen when a phone runs out of space.</p>`)}`, `${btn('Save the original file', 'is-wide is-big', 'save')}<div class="g-btns is-fill g-halt-b">${btn('Restore a backup', 'is-quiet')}${btn('Start fresh', 'is-quiet')}</div>`)
S.newer = () => halt('This was saved by a newer GURU.', `<p class="g-voice is-s">Reload to get the newest version. What you saved stays where it is.</p>`, `${btn('Reload', 'is-wide is-big', 'redo')}<button class="g-link g-stop">Save a backup first</button>`)
S.broke = () => halt('Something broke on this screen.', `<p class="g-voice is-s">Your data is safe on this phone. Reloading usually helps.</p>${fold('Tell us what happened', `<p class="g-sub">Copy this and send it to the person who invited you. It contains no names and no birthdays.</p><p class="g-sub g-code">People, person page: cannot read "sign" of null</p>${btn('Copy', 'is-quiet is-small', 'copy')}`)}`, `${btn('Reload', 'is-wide is-big', 'redo')}<div class="g-btns is-fill g-halt-b">${btn('Go to Today', 'is-quiet')}${btn('Save a backup', 'is-quiet')}</div>`)

/* ---- Installing ---- */
const steps = a => `<ol class="g-steps">${a.map(([icon, t, s]) => `<li><span class="g-start-i">${ic(icon)}</span><p><b>${t}</b>${s ? `<span>${s}</span>` : ''}</p></li>`).join('')}</ol>`
const HOME = [['share', 'Tap Share', 'In Safari. Some phones hide it behind the three dots.'], ['home', 'Choose “Add to Home Screen”', 'Leave “Open as Web App” on, then tap Add.']]
const CODE = `<div class="g-note"><p>Your invite code<b>LOTUS-7</b></p>${btn('Copy', 'is-small', 'copy')}</div>`
/* An iPhone in Safari, before anything is typed: what a website saves there is deleted after seven days without a visit, and does not move to the home screen */
/* ?v=code: the invite came with a link. GURU hands the code over in a cookie, the only thing that moves to the home screen. It also stands here, in case that fails */
S.gatehome = ({ v } = {}) => { const d = G.days[G.today], code = v === 'code'
  return step('thu', `<section class="g-leaf g-step-l" data-day="thu"><header class="g-bind"><span class="g-word">GURU</span></header><i class="g-torn" data-day="wed"></i><div class="g-page">${dateOf(d)}<p class="g-say">Put GURU on your home screen first.</p></div><i class="g-under is-1" data-day="fri"></i></section>`,
    `${steps([...HOME, ['star', 'Open GURU from there', code ? 'It may ask for your invite code once.' : 'You need your invite code once.']])}${code ? CODE : ''}<p class="g-sub g-foot2">Safari deletes what a website saved when you don't open it for seven days. On the home screen it stays.</p>`, `<button class="g-link g-stop">Go on in Safari</button>`) }
/* GURU opened from a message, in the small browser of another app (Instagram, Messenger, Zalo). It can't go to the home screen from there, and what is saved stays inside that app.
   Most of them let a button open the real browser (?v=open on an iPhone, ?v=android). Instagram, Messenger and Facebook on an iPhone don't: there the way leads over their own menu */
const OUT = name => steps([['more', 'Tap the three dots', 'In a corner of this window. Some apps show an arrow or a compass.'], ['web', 'Choose “Open in browser”', `Some apps say “Open in ${name}” or “Open in external browser”.`]])
const ADDRESS = there => `<div class="g-note"><p>Or open this link in ${there}<b>apex-tech-llc.github.io/guru</b></p>${btn('Copy', 'is-small', 'copy')}</div>`
S.gateapp = ({ v } = {}) => { const d = G.days[G.today], droid = v === 'android', there = droid ? 'your browser' : 'Safari', out = OUT(droid ? 'Chrome' : 'Safari') + ADDRESS(there)
  const why = 'GURU is open inside another app, which may not keep what you write here.'
  return step('thu', `<section class="g-leaf g-step-l" data-day="thu"><header class="g-bind"><span class="g-word">GURU</span></header><i class="g-torn" data-day="wed"></i><div class="g-page">${dateOf(d)}<p class="g-say">Open GURU in ${there} first.</p></div><i class="g-under is-1" data-day="fri"></i></section>`,
    v ? `<p class="g-voice is-s">${why}</p>${fold('The button does nothing?', out)}` : `${out}<p class="g-sub g-foot2">${why}</p>`,
    `${v ? btn(droid ? 'Open in my browser' : 'Open in Safari', 'is-wide is-big', 'web') : ''}<button class="g-link g-stop">Go on here</button>`) }
/* Somebody who started in the browser takes the data along. GURU on the home screen knows nothing yet but the invite code, and when that did not move it asks for it: it stands here when GURU still has it */
S.install = () => ({ day: 'thu', html: S.me().html + sheet('Take GURU to your home screen', `<p>It opens like an app and works without internet. What you entered here does not move by itself, so take it along.</p>
${steps([['save', 'Save a backup', 'One file, on this phone.'], ...HOME, ['star', 'Open GURU there and tap “Restore a backup”', 'It may ask for your invite code first. Then choose the file you saved.']])}${CODE}`, btn('Save a backup', 'is-wide', 'save')) })
/* Everywhere else the browser can do it in one tap. Shown once, on the second visit */
S.installnote = () => { const t = S.today(), card = `<section class="g-sec" style="order:0"><div class="g-card g-get"><img class="g-getpic" src="icon/full.svg" alt=""><div><p class="g-strong">Put GURU on your home screen</p><p class="g-sub">It opens like an app and works without internet.</p><div class="g-btns">${btn('Install', 'is-small')}<button class="g-link">Not now</button></div></div></div></section>`
  return { ...t, html: t.html.replace('<div class="g-view">', `<div class="g-view">${card}`) } }

/* ---- Notes that come and go ---- */
S.undo = () => { const t = S.people(); return { ...t, html: t.html + toast('Minh is removed.', 'Undo') } }
S.update = () => { const t = S.week(); return { ...t, html: t.html + toast('A new version is ready.', 'Reload', true) } }
S.nosave = () => { const t = S.today(); return { ...t, html: banner("GURU can't save right now.", 'This phone is out of space.', btn('Save a backup', 'is-small')) + t.html } }

/* ---- Sharing a day ---- */
/* The picture, 360 x 450 units drawn three times as large. Nothing about other people, plans or the birthday is in it */
const picture = d => `<div class="g-pic" data-day="${d.key}"><div class="g-pic-h"><span class="g-word">GURU</span><span>${d.weekday}</span></div><i class="g-torn" data-day="${keyOf(addDays(d.date, -1))}"></i><div class="g-page"><div class="g-date"><b class="g-num">${d.numeral}</b><div class="g-date-t"><span class="g-date-w">${d.month}</span><span class="g-date-l">${moon(d.moon, 7)}${d.lunar}</span><span class="g-kind">${cell(d.level)}${d.kind}</span></div></div><p class="g-say">${d.say}</p><div class="g-tide" data-tide="${d.date}" data-h="150"></div></div></div>`
S.picture = () => ({ day: 'thu', html: picture(G.days[G.today]) })
S.share = () => ({ day: 'thu', html: S.today().html + sheet('Share this day', `<div class="g-pic-in">${picture(G.days[G.today])}</div><div class="g-rows">${sets('Show my good hours', true)}</div><p class="g-sub">No names, no plans and no birthday are in the picture.</p>`, `<div class="g-btns is-fill">${btn('Share', '', 'share')}${btn('Save', 'is-quiet', 'save')}</div>`) })

/* ---- Your data ---- */
S.delall = () => { const n = G.counts; return { day: 'thu', html: S.me().html + sheet('Delete everything?', `<p class="g-voice is-s">This removes your birthday, ${n.people} people, ${n.meetings} meetings, ${n.goals} goals and every note from this phone. After that, only a backup brings them back.</p><div class="g-rows g-foot">${row({ lead: ic('save'), title: 'Save a backup first', sub: 'The last one is from 3 January. 11 changes since then.', end: chev, tag: 'button' })}</div>`, `${btn('Keep everything', 'is-wide')}<div class="g-btns is-fill g-halt-b">${btn('Delete everything', 'is-line', 'trash')}</div>`) } }
const countsOf = a => `<ul class="g-counts">${a.map(([n, t]) => `<li><b>${n}</b>${t}</li>`).join('')}</ul>`
S.restore = () => { const n = G.counts; return { day: 'thu', html: S.me().html + sheet('Restore this backup?', `<p>Saved on 3 January 2027, at 9:12 pm.</p>${countsOf([[6, 'people'], [16, 'meetings'], [7, 'goals'], [9, 'rated days']])}<p class="g-sub">It replaces what is on this phone now: ${n.people} people, ${n.meetings} meetings, ${n.goals} goals and ${n.rated} rated days.</p><div class="g-rows g-foot">${sets('Save what is here first', true)}</div>`, `<div class="g-btns is-fill">${btn('Cancel', 'is-quiet')}${btn('Restore')}</div>`) } }

/* ---- Goals and looking back ---- */
S.addgoal = () => ({ day: 'thu', html: S.week().html + sheet('New goal', form(field('What do you want?', input('Walk after lunch', 'One thing, in your words')), group('By when?', `<div class="g-chips">${['This week', 'This month', 'This year', 'This chapter'].map((t, i) => chip(t, i === 0)).join('')}</div>`), group('What kind?', seg(['One thing to finish', 'A habit'], 'A habit')), group('How many times a week?', `<div class="g-week7">${[1, 2, 3, 4, 5, 6, 7].map(n => dayToggle(n, `${n} times a week`, n === 3)).join('')}</div>`, 'Miss one and nothing breaks. GURU only counts the week.')), btn('Add goal', 'is-wide')) })
const FACT = { meetings: 'talk', goal: 'goal', days: 'sun' }
S.review = () => ({ day: 'sun', html: S.week().html + sheet('How was your week?', `<ul class="g-facts3">${G.lookback.facts.map(f => `<li class="g-fact">${ic(FACT[f.id], 'is-s')}${f.text}</li>`).join('')}</ul>${form(field('What went well?', area('', '', 'is-two', 2)), field('What got in the way?', area('', '', 'is-two', 2)), field('One thing for next week', input('', 'It becomes a goal')))}<p class="g-sub g-foot">${wrote(G.lookback.last)}</p>`, btn('Save', 'is-wide')) })

/* ---- Ask, while an answer is being written. Only with an AI key; without one the answer is there at once ---- */
S.writing = () => ({ day: 'thu', html: askPage(`<div class="g-talk">${mine('Help me plan the move with Linh')}<div class="g-says g-wait" role="status">${wave}<p class="g-sub">GURU is writing</p>${btn('Stop', 'is-quiet is-small', 'stop')}</div></div>`, ib('more', 'More')) })

/* ---- The lunar day, for people who keep the almanac ---- */
S.lunarday = () => { const t = S.today(), L = G.lunarday
  const lot = sec('Lunar day', `<p class="g-under-h">${L.title}</p><ul class="g-lot">${L.hours.filter(h => h.state !== 'past').map(h => `<li><b>${h.when}</b><span>${h.name}</span></li>`).join('')}</ul><p class="g-sub g-foot">Good hours in the almanac. They are the same for everyone.</p>`, { order: 8 })
  return { ...t, html: t.html.replace(/<\/div><\/div><\/main>/, `${lot}</div></div></main>`) } }
