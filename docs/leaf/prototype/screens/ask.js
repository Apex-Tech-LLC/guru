/* Ask: a guide with clear abilities. What you write is an ink bubble, what GURU says stands straight on the page */
const mine = t => `<p class="g-mine">${t}</p>`
const says = (t, more = '') => `<div class="g-says"><p class="g-voice is-s">${t}</p>${more}</div>`
const composer = (ph = 'Ask GURU') => `<form class="g-compose"><div class="g-compose-in"><textarea rows="1" aria-label="Ask GURU" placeholder="${ph}"></textarea><button type="button" class="g-compose-b" aria-label="Send">${ic('send')}</button></div></form>`
const OFFLINE = 'Works offline. Ask about days, hours and people, or tell me what to write down.', ONLINE = 'Answers come from Gemini. Your notes go with the question.'
const askPage = (body, line = OFFLINE) => shell('Ask', `<div class="g-ask">${bar('Ask', ib('more', 'More'))}<div class="g-view"><p class="g-sub g-honest">${line}</p>${body}</div></div>${composer()}`)
const starter = (icon, t, s) => row({ lead: `<span class="g-start-i">${ic(icon)}</span>`, title: t, sub: s, tag: 'button' })
/* First visit, and after "Clear": one example of each thing it can do, taken from your own day */
S.asknew = () => ({ day: 'thu', html: askPage(`<p class="g-voice g-start">What do you need to know, Sam?</p>${rows([
  starter('clock', 'When should I ask Dana for more budget?', 'Find a time'), starter('check', 'Get me ready for my 3 pm', 'Get ready for a meeting'),
  starter('people', 'How does Linh like to be asked?', 'Look someone up'), starter('note', 'Note on Linh: keys on the 28th', 'Write something down')])}`) })
/* Under the newest answer stand up to three next questions. They go away when the next question is asked */
const nextq = (...a) => `<div class="g-chips g-nextq">${a.map(t => chip(t)).join('')}</div>`
const timeCard = rs => `<div class="g-card g-acard">${rows(rs)}</div>`
const draft = (kind, text, more = '') => `<div class="g-card g-draft"><p class="g-sub">${kind}</p><p class="g-voice">${text}</p>${more}<div class="g-btns">${btn('Save', 'is-small')}${btn('Change', 'is-quiet is-small')}</div></div>`
S.ask = () => { const n = G.dana.next, then = G.dana.shared[1]; return { day: 'thu', html: askPage(`<div class="g-talk">
${mine('When should I ask Dana for more budget?')}
${says('You meet Dana today at 3, and that is your best hour. Ask then. If today is not right, Tuesday is good too.', timeCard([row({ lead: sw(n.hour.kind), title: n.when, sub: n.title, end: chev, tag: 'a' }), row({ lead: sw('good'), title: then.when, sub: 'Good for both of you', end: ib('add', 'Add to calendar') })]))}
${mine('Note on Linh: keys on the 28th')}
${says('I will keep this with Linh.', draft('Note for Linh', 'Keys on the 28th', `<div class="g-rows">${row({ title: 'Show it again on 28 January', end: toggle('Show it again on 28 January', true) })}</div>`))}
${nextq('What do I say to Dana first?', 'How is Monday?', 'Who should I write to?')}</div>`) } }
/* When it does not know: say so once, offer three things that work */
S.asklost = () => { const n = G.counts; return { day: 'thu', html: askPage(`<div class="g-talk">
${mine('What do you know about me?')}
${says(`Your birthday, your birth time within an hour, ${n.people} people, ${n.meetings} meetings and ${n.goals} goals. All of it stays on this phone.`, timeCard([row({ title: G.me.born, sub: 'Told by you', end: chev, tag: 'a' }), row({ title: `You rated ${n.rated} of the last 14 days`, sub: G.record.line, end: chev, tag: 'a' })]))}
${mine('Will I win the lottery?')}
${says('I can\'t tell you that, and nobody else can. I know good hours, the people you added and what you wrote down.')}
${nextq('When is my best hour today?', 'What is open with Dana?', 'How is next week?')}</div>`) } }

/* ---- Every kind of card once, with Sam's real days. Cards that are rows stand together in one box ---- */
/* Days: a day, what is planned, a date in both calendars */
const dayRow = (iso, name, text) => row({ lead: mini(iso, 'is-s'), title: name, sub: text, end: chev, tag: 'a' })
S.askday = () => { const d = G.days['2027-01-09'], tet = G.days['2027-02-06']; return { day: 'thu', html: askPage(`<div class="g-talk">
${mine('How is Saturday?')}
${says('Saturday is a steady day. Your best time is from 3:30 to 4:30 pm, for learning something from a friend.', timeCard([dayRow(d.date, 'Saturday, 9 January', cell(d.level) + d.say)]))}
${mine('What do I have on Monday?')}
${says('One meeting, and it stands in a good hour for you.', timeCard(G.monday.map(m => row({ lead: mark(m.faces[0]), title: m.title, sub: `${m.time}, with ${m.with}`, end: chev, tag: 'a' }))))}
${mine('When is Tết?')}
${says('Tết is on Saturday, 6 February. That is 30 days from today.', timeCard([dayRow(tet.date, 'Saturday, 6 February 2027', `<span class="g-date-l">${moon(tet.moon, 7)}${tet.lunar}</span>`)]))}
${nextq('How is that day?', 'When is the next full moon?', 'How is next week?')}</div>`) } }
/* People: what is open can be ticked here, one person to write to, and words that can be changed before they go out */
const words = (text, ...b) => `<div class="g-card g-draft"><p class="g-voice">${text}</p><div class="g-btns">${b.join('')}</div></div>`
S.askpeople = () => { const p = G.reach; return { day: 'thu', html: askPage(`<div class="g-talk">
${mine('What is open with Dana?')}
${says('One thing. Do it before you see Dana at 3 today.', timeCard(OPEN()))}
${mine('Who should I write to?')}
${says('Write to Linh. A short hello is enough.', `<div class="g-card g-acard">${rows([row({ lead: mark(p), title: p.name, sub: p.line, end: chev, tag: 'a' })])}<div class="g-btns">${btn('Write to ' + p.first, 'is-quiet is-small', 'text')}</div></div>`)}
${mine('Tell Dana I will be late')}
${says('Here are the words. You can change them before they go out.', words('I will be a little late for our meeting at 3. Please start without me.', btn('Change or send', 'is-small', 'text'), btn('Copy', 'is-quiet is-small', 'copy')))}
${nextq('Make it softer', 'What do I say to Dana first?')}</div>`) } }
/* Writing down: saved, still open, and (?v=changed) changed by the next sentence. A time can also go to the calendar, which can ring */
const plan3 = (kind, text) => `<div class="g-card g-draft"><p class="g-sub">${kind}</p><p class="g-voice">${text}</p><div class="g-btns">${btn('Save', 'is-small')}${btn('Change', 'is-quiet is-small')}${ib('add', 'Add to calendar')}</div></div>`
S.askwrite = ({ v } = {}) => ({ day: 'thu', v, html: askPage(`<div class="g-talk">
${mine('Remind me to call the bank tomorrow at 10')}
${says('You will see it tomorrow when you open GURU. I cannot ring at 10, but your calendar can.', timeCard([row({ lead: `<span class="g-start-i">${ic('check')}</span>`, title: 'Call the bank', sub: 'Saved for tomorrow at 10 am', end: ib('add', 'Add to calendar'), tag: 'div' })]))}
${mine('Walk with Linh on Saturday at noon')}
${says('That hour is slow for you, so expect delays. Your best time on Saturday is from 3:30 to 4:30 pm.', v === 'changed' ? '<p class="g-sub">Changed below.</p>' : plan3('Meeting on Saturday, 9 January, 12 to 1 pm', 'Walk with Linh'))}
${v === 'changed' ? `${mine('Make it 3:30 pm')}
${says('Done. That is your best time of the day.', plan3('Meeting on Saturday, 9 January, 3:30 to 4:30 pm', 'Walk with Linh'))}
${nextq('Is Sunday better?', 'How does Linh like to be asked?')}` : nextq('Make it 3:30 pm', 'Is Sunday better?')}</div>`) })
/* What GURU keeps for you: notes as they were typed, goals that can be ticked, and the way to a place in the app */
S.askmemory = () => ({ day: 'thu', html: askPage(`<div class="g-talk">
${mine('What did I write about Linh?')}
${says('One note, from 3 December.', timeCard(G.linh.notes.map(n => `<button class="g-notes"><span>${n.text}</span><span class="g-sub">Linh, ${n.when}</span></button>`)))}
${mine('How are my goals this week?')}
${says('Two are open. “Walk after lunch” needs one more time.', timeCard(G.goals.week.map(goalRow)))}
${mine('How do I save a backup?')}
${says('Tap the line below. You get one file with everything you wrote, so keep it in a safe place.', timeCard([row({ lead: `<span class="g-start-i">${ic('save')}</span>`, title: 'Save a backup', sub: 'The last one is from 3 January', tag: 'button' })]))}
${nextq('Who can see what I write?', 'How do I change a meeting?')}</div>`) })
/* Somebody in danger gets people, not a reading: no chips, no card about days, and never an AI answer */
S.asksafe = () => ({ day: 'thu', html: askPage(`<div class="g-talk">
${mine('I don\'t want to live anymore')}
${says('That sounds very hard, and you do not have to carry it alone. Please talk to a person now. Call or text 988. It is free, private and open day and night. If someone is in danger this minute, call 911.', `<div class="g-calls">${btn('Call 988', 'is-wide', 'phone')}${btn('Text 988', 'is-quiet is-wide', 'text')}${btn('Find a helpline', 'is-quiet is-wide', 'web')}</div>`)}</div>`) })

/* ---- The two sheets of Ask ---- */
/* Everything here can be tapped and is asked at once. The names and days are the user's own */
const egs = (title, lines) => sec(title, `<div class="g-rows g-egs">${lines.map(t => `<button>${t}</button>`).join('')}</div>`)
S.askmore = () => ({ day: 'thu', html: S.ask().html + sheet('What else GURU can do', `<p>Tap a line to try it.</p>
${egs('Days and hours', ['When is my best hour today?', 'Is 4 pm tomorrow good for signing the lease?', 'How is next week?'])}
${egs('People', ['How do I give Alex bad news?', 'Get me ready for my next meeting', 'Whose birthday is next?'])}
${egs('Writing down', ['Remind me to call the bank tomorrow', 'Lunch with Linh on Saturday at noon', 'I want to read one book a month'])}
${egs('Words to send', ['Tell Dana I will be late', 'Help me say no to Priya'])}
${egs('Calendar', ['When is Tết?', 'What is 10/3 lunar this year?', 'What do I have on Monday?'])}
${egs('Looking back', ['How often did I meet Priya last month?', 'Which hours work best for me?'])}
${egs('GURU itself', ['Is astrology real?', 'Who can see what I write?', 'How do I save a backup?'])}
<div class="g-rows g-foot">${opens('AI answers', 'Off. Ask works without it')}</div>`, `<button class="g-link g-del">${ic('trash', 'is-s')}Clear this conversation</button>`) })
/* A key of one's own. ?v=on: it works */
const SENDS = 'GURU sends your question, your last messages, what it knows about that day, and your notes about the people in it. With a free key, Google may use that to improve its products.'
S.ai = ({ v } = {}) => ({ day: 'thu', html: S.me().html + sheet('AI answers', v === 'on' ? `<p>Gemini answers in Ask when you are online. Without internet GURU answers by itself.</p>
<div class="g-rows g-foot">${row({ lead: `<span class="g-start-i">${ic('check')}</span>`, title: 'Your Google key works', sub: 'It ends in 7Kd2' })}${opens('Use another key')}</div>
<p class="g-sub g-foot">${SENDS}</p>` : `<p>Ask works without it. With your own key, an AI service can answer what GURU cannot.</p>
${form(group('Which service?', seg(['Google', 'OpenAI', 'Other'], 'Google')), field('Your key', input('', 'Paste it here', 'type="password" autocomplete="off"'), 'It stays on this phone and is never part of a backup.'))}
${link('Get a key from Google', 'web')}
<p class="g-sub g-foot">${SENDS}</p>`, v === 'on' ? `${btn('Done', 'is-wide')}<button class="g-link g-del">Turn off AI answers</button>` : btn('Check and save', 'is-wide')) })
