/* People: the list, one person, adding one */
const NEED = { meeting: 'clock', birthday: 'gift', 'follow-up': 'check', cold: 'text' }
const who = (p, on) => `<a class="g-row g-person" href="#"${on ? ' aria-current="true"' : ''}>${mark(p)}<span class="g-row-t"><b>${p.name}</b><span>${p.sub}</span><span class="g-live">${ic(NEED[p.need], 'is-s')}${p.live}</span></span></a>`
const SHORT = { 'sample-dana': 'One to one, 3 pm today', 'sample-mom': 'Choose a day for lunch by Sunday' }
const list = on => `<div class="g-find"><span>${ic('search')}</span><input class="g-input" aria-label="Search people" placeholder="Search people and notes"></div>
<div class="g-chips g-filter">${['All', 'Work', 'Personal', 'No birthday'].map((t, i) => chip(t, i === 0)).join('')}</div>
<div class="g-rows">${G.people.map(p => who({ ...p, live: SHORT[p.id] ?? p.live }, p.id === on)).join('')}</div>
<div class="g-btns g-foot">${link('Import contacts', 'save')}</div>`
const peopleBar = bar('People', btn('Add', 'is-quiet is-small', 'plus'))
S.people = () => ({ day: 'thu', html: shell('People', `<div class="g-split"><div class="g-split-a">${peopleBar}<div class="g-view">${list(G.dana.id)}</div></div><div class="g-split-b">${person(G.dana, { back: false })}</div></div>`) })
S.nobody = () => ({ day: 'thu', html: shell('People', `${peopleBar}<div class="g-view"><div class="g-empty"><p class="g-voice">Add the first person you deal with this week.</p><p class="g-sub">A name and a role are enough. With a birthday, GURU can also say how they like to be asked.</p><div class="g-btns">${btn('Add someone', '', 'plus')}${btn('Import contacts', 'is-quiet', 'save')}</div>${link('Show me with sample people')}</div></div>`) })

const trait = r => `<div class="g-trait"><p class="g-strong">${r.title}</p><p class="g-voice is-s">${r.text}</p></div>`
const fact = (title, sub, tag, end = '') => row({ title, sub, end: `${tag ? `<span class="g-tag">${tag}</span>` : ''}${end}` })
const due = f => row({ lead: check(f.text), title: f.text, sub: f.due })
function person(p, { back = true } = {}) {
  const f = p.first, blank = p.key === 'blank', work = p.lens === 'work'
  return `<header class="g-bar is-back">${back ? ib('left', 'Back to people') : ''}<span class="g-gap"></span>${ib('edit', `Edit ${f}`)}</header><article class="g-view g-page-p">
<header class="g-id"><span class="g-mini is-l" data-day="${p.key}" aria-hidden="true">${p.numeral ?? p.initials}</span><div><h1 class="g-title">${p.name}</h1><p class="g-sub">${p.sub}${p.org && !p.sub.includes(p.org) ? ` at ${p.org}` : ''}</p><p class="g-sub">${p.born ? p.born + '. ' : 'Born on 13 January. '}${p.countdown}.</p></div></header>
<div class="g-btns is-fill">${btn('Write', 'is-quiet is-small', 'text')}${btn('Call', 'is-quiet is-small', 'phone')}${btn('Email', 'is-quiet is-small', 'mail')}</div>
${sec('Next', `${p.next ? `<div class="g-card g-up"><p class="g-sub">${p.next.when}, ${p.next.until.replace('in 1 days', 'after the data review')}</p><p class="g-h">${p.next.title}</p>${kindtag(p.next.hour.kind, p.next.hour.label)}<p class="g-voice is-s">${p.next.hour.text}</p>${btn('Open prep', 'is-wide')}</div>` : `<p class="g-voice is-s">Nothing planned. ${p.shared[0].when} is good for both of you.</p><div class="g-btns g-foot">${btn(`Plan time with ${f}`, 'is-quiet is-small', 'plan')}</div>`}${p.open.length ? rows(p.open.map(due)) : ''}${link('Add a follow-up', 'plus')}`)}
${sec(`Today with ${f}`, `<p class="g-voice">${p.today}</p><p class="g-fact g-hournow">${sw('even')}${p.nowText}</p>${p.shared.length ? `<h3 class="g-strong g-h3">Good times for both of you</h3>${rows(p.shared.map((s, i) => row({ lead: sw(i ? 'good' : 'best'), title: s.when, end: ib('add', 'Add to calendar') })))}` : ''}`)}
${blank ? sec(`How to work with ${f}`, `<p class="g-voice is-s">GURU knows the day and the month. With the year it can also say how ${f} likes to be asked, and when.</p><div class="g-btns g-foot">${btn('Add the year', 'is-quiet is-small', 'plus')}</div>`) : sec(work ? `How to work with ${f}` : `You and ${f}`, `<div class="g-rows">${p.rows.map(trait).join('')}</div>${fold('Go deeper', `<div class="g-rows">${p.more.map(trait).join('')}</div><h3 class="g-h g-h3">You two</h3>${pairs(p.pair)}`)}`)}
${sec('Notes', `<div class="g-addline"><input class="g-input" aria-label="New note" placeholder="Write a note about ${f}"></div><div class="g-rows">${p.notes.map(n => `<div class="g-notes"><p>${n.text}</p><p class="g-sub">${n.when}</p></div>`).join('')}</div>`)}
${sec('What GURU knows', rows([fact(p.born ? p.born.replace('Born ', '') : '13 January', `Birthday. ${p.source}`, 'Confirmed'), blank ? fact('Birth year', `With it, GURU can read ${f}'s chart.`, 'Not known') : fact('Birth time', p.signs.missing.replace('GURU leaves Moon and Rising out', 'the Moon and Rising signs stay out'), 'Not known'), ...(blank ? [] : [row({ title: `${f}'s chart`, sub: `Sun in ${p.signs.sun}`, end: chev, tag: 'a' })])]))}
${p.keep ? `<p class="g-keep">${ic('lock', 'is-s')}${p.keep}</p>` : ''}
<div class="g-last">${btn(`I talked to ${f} today`, 'is-line is-wide')}${btn(`Ask GURU about ${f}`, 'is-quiet is-wide', 'ask')}<button class="g-link g-del">${ic('trash', 'is-s')}Delete ${f}</button></div></article>`
}
const pairs = ps => ['easy', 'hard'].map(k => { const a = ps.filter(p => p.id.endsWith(k)); return a.length ? `<div class="g-trait"><p class="g-strong">${k === 'easy' ? 'What comes easily' : 'What needs care'}</p>${a.map(x => `<p class="g-voice is-s">${x.text}</p>`).join('')}</div>` : '' }).join('')
const onPhone = p => shell('People', `<div class="g-split is-open"><div class="g-split-a">${peopleBar}<div class="g-view">${list(p.id)}</div></div><div class="g-split-b">${person(p)}</div></div>`)
S.person = () => ({ day: 'thu', html: onPhone(G.dana) })
S.friend = () => ({ day: 'thu', html: onPhone({ ...G.linh, countdown: 'Last talk 35 days ago' }) })
S.client = () => ({ day: 'thu', html: onPhone({ ...G.minh, numeral: 13, next: { ...G.minh.next, until: 'with Priya' } }) })

const dateFields = (d, m, y) => `<div class="g-cols3"><input class="g-input" inputmode="numeric" aria-label="Day" placeholder="Day" value="${d}"><select class="g-select" aria-label="Month"><option>${m}</option></select><input class="g-input" inputmode="numeric" aria-label="Year" placeholder="Year" value="${y}"></div>`
const ROLES = ['Boss', 'Coworker', 'My team', 'Client', 'Investor', 'Friend', 'Family', 'Partner', 'Dating', 'Other']
const personForm = (name, d, m) => form(field('Name', input(name)), group('Who is this to you?', `<div class="g-chips">${ROLES.map((t, i) => chip(t, !!name && i === 1)).join('')}</div>`),
  group('Birthday', dateFields(d, m, ''), "Leave the year empty if you don't know it. A reminder still works."))
S.addperson = () => ({ day: 'thu', html: S.people().html + sheet('Add someone', `${personForm('Kim Ngo', '4', 'May')}${form(field('How do you know it?', select('They told me')))}${fold('More: birth time, city, company, phone', '')}`, btn('Add Kim', 'is-wide')) })
