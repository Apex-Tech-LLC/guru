/* People: the list, one person, adding one */
const NEED = { meeting: 'clock', birthday: 'gift', 'follow-up': 'check', cold: 'text' }
const who = (p, on) => `<a class="g-row g-person" href="#"${p.id === on ? ' aria-current="true"' : ''}>${mark(p)}<span class="g-row-t"><b>${p.name}</b><span>${p.sub}</span>${p.need ? `<span class="g-live">${ic(NEED[p.need], 'is-s')}${p.live}</span>` : `<span>${p.live}</span>`}</span></a>`
const list = (on, people = G.people) => `<div class="g-find"><span>${ic('search')}</span><input class="g-input" aria-label="Search people" placeholder="Search people and notes"></div>
<div class="g-chips g-filter">${['All', 'Work', 'Personal', 'No birthday'].map((t, i) => chip(t, i === 0)).join('')}</div>
<div class="g-rows">${people.map(p => who(p, on)).join('')}</div>
<div class="g-btns g-foot">${link('Import contacts', 'save')}</div>`
const peopleBar = bar('People', btn('Add', 'is-quiet is-small', 'plus'))
S.people = () => ({ day: 'thu', html: shell('People', `<div class="g-split"><div class="g-split-a">${peopleBar}<div class="g-view">${list(G.dana.id)}</div></div><div class="g-split-b">${person(G.dana, { back: false })}</div></div>`) })
S.nobody = () => ({ day: 'thu', html: shell('People', `${peopleBar}<div class="g-view"><div class="g-empty"><p class="g-voice">Add the first person you deal with this week.</p><p class="g-sub">A name and a role are enough. With a birthday, GURU can also say how they like to be asked.</p><div class="g-btns">${btn('Add someone', '', 'plus')}${btn('Import contacts', 'is-quiet', 'save')}</div>${link('Show me with sample people')}</div></div>`) })

const trait = r => `<div class="g-trait"><p class="g-strong">${r.title}</p><p class="g-voice is-s">${r.text}</p></div>`
const traits = a => `<div class="g-rows">${a.map(trait).join('')}</div>`
/* What nobody knows yet opens the form that fills it */
const fact = (title, sub, tag) => { const open = tag === 'Not known'; return row({ title, sub, end: `<span class="g-tag">${tag}</span>${open ? chev : ''}`, tag: open ? 'a' : 'div' }) }
const due = f => row({ lead: check(f.text), title: f.text, sub: f.due })
const nextWith = n => `<div class="g-card g-up"><div><p class="g-sub">${n.when}${n.until ? `, ${n.until}` : ''}</p><p class="g-h">${n.title}</p>${n.with ? `<p>With ${n.with}</p>` : ''}</div>${kindtag(n.hour.kind, n.hour.label)}<p class="g-voice is-s">${n.hour.text}</p>${btn('Open prep', 'is-wide')}</div>`
const together = pair => [['What comes easily', pair.easy], ['What needs care', pair.hard]].filter(([, a]) => a.length).map(([title, a]) => `<div class="g-trait"><p class="g-strong">${title}</p>${a.map(x => `<p class="g-voice is-s">${x.text}</p>`).join('')}</div>`).join('')
function person(p, { back = true } = {}) {
  const f = p.first, has = G.reachable[p.id], two = together(p.pair)
  return `<header class="g-bar is-back">${back ? ib('left', 'Back to people') : ''}<span class="g-gap"></span>${ib('edit', `Edit ${f}`)}</header><article class="g-view g-page-p">
<header class="g-id"><span class="g-mini is-l" data-day="${p.key}" aria-hidden="true">${p.numeral ?? p.initials}</span><div><h1 class="g-title">${p.name}</h1><p class="g-sub">${p.sub}</p><p class="g-sub">${p.born ? p.born + '. ' : ''}${p.countdown}.</p></div></header>
<div class="g-btns is-fill">${btn('Write', 'is-quiet is-small', 'text')}${has.phone ? btn('Call', 'is-quiet is-small', 'phone') : ''}${has.email ? btn('Email', 'is-quiet is-small', 'mail') : ''}</div>
${sec('Next', `${p.next ? nextWith(p.next) : `<p class="g-voice is-s">Nothing planned.${p.shared.length ? ` ${p.shared[0].when} is good for both of you.` : ''}</p><div class="g-btns g-foot">${btn(`Plan time with ${f}`, 'is-quiet is-small', 'plan')}</div>`}${p.open.length ? rows(p.open.map(due)) : ''}${link('Add a follow-up', 'plus')}`)}
${sec(`Today with ${f}`, `<p class="g-voice">${p.today}</p><p class="g-fact g-hournow">${sw(p.now.kind)}${p.now.text}</p>${p.shared.length ? `<h3 class="g-strong g-h3">Good times for both of you</h3>${rows(p.shared.map(s => row({ lead: `<span class="g-mini is-s" data-day="${s.key}" aria-hidden="true">${s.numeral}</span>`, title: s.when, end: ib('add', 'Add to calendar') })))}` : ''}`)}
${sec(p.lens === 'work' ? `How to work with ${f}` : `You and ${f}`, p.rows.length ? `${traits(p.rows)}${fold('Go deeper', `${traits(p.more)}${two ? `<h3 class="g-h g-h3">You two</h3>${two}` : ''}`)}`
    : `<p class="g-voice is-s">${p.signs.missing}</p><div class="g-btns g-foot">${btn('Add the birthday', 'is-quiet is-small', 'plus')}</div>`)}
${sec('Notes', `<div class="g-addline"><input class="g-input" aria-label="New note" placeholder="Write a note about ${f}"></div><div class="g-rows">${p.notes.map(n => `<div class="g-notes"><p>${n.text}</p><p class="g-sub">${n.when}</p></div>`).join('')}</div>`)}
${sec('What GURU knows', rows(p.facts.map(f => fact(f.title, f.sub, f.tag))))}
${p.keep ? `<p class="g-keep">${ic('lock', 'is-s')}${p.keep}</p>` : ''}
<div class="g-last">${btn(`I talked to ${f} today`, 'is-line is-wide')}${btn(`Ask GURU about ${f}`, 'is-quiet is-wide', 'ask')}<button class="g-link g-del">${ic('trash', 'is-s')}Delete ${f}</button></div></article>`
}
const onPhone = (p, people) => ({ day: 'thu', html: shell('People', `<div class="g-split is-open"><div class="g-split-a">${peopleBar}<div class="g-view">${list(p.id, people)}</div></div><div class="g-split-b">${person(p)}</div></div>`) })
S.person = () => onPhone(G.dana)
S.friend = () => onPhone(G.linh)
/* The day and the month are known, the year is not */
S.client = () => onPhone(G.minh)
/* Only a name and a role */
S.nobirthday = () => onPhone(G.kim, G.added)

const dateFields = (d, m, y) => `<div class="g-cols3"><input class="g-input" inputmode="numeric" aria-label="Day" placeholder="Day" value="${d}"><select class="g-select" aria-label="Month"><option>${m}</option></select><input class="g-input" inputmode="numeric" aria-label="Year" placeholder="Year" value="${y}"></div>`
const ROLES = ['Boss', 'Coworker', 'My team', 'Client', 'Investor', 'Friend', 'Family', 'Partner', 'Dating', 'Other']
const personForm = (name, d, m) => form(field('Name', input(name)), group('Who is this to you?', `<div class="g-chips">${ROLES.map((t, i) => chip(t, !!name && i === 1)).join('')}</div>`),
  group('Birthday', dateFields(d, m, ''), "Leave the year empty if you don't know it. A reminder still works."))
S.addperson = () => ({ day: 'thu', html: S.people().html + sheet('Add someone', `${personForm('Kim Ngo', '4', 'May')}${form(field('How do you know it?', select('They told me')))}${fold('More: birth time, city, company, phone', '')}`, btn('Add Kim', 'is-wide')) })
