/* Ask: a guide with clear abilities. What you write is an ink bubble, what GURU says stands straight on the page */
const mine = t => `<p class="g-mine">${t}</p>`
const says = (t, more = '') => `<div class="g-says"><p class="g-voice is-s">${t}</p>${more}</div>`
const composer = (ph = 'Ask GURU') => `<form class="g-compose"><div class="g-compose-in"><input aria-label="Ask GURU" placeholder="${ph}"><button type="button" class="g-compose-b" aria-label="Send">${ic('send')}</button></div></form>`
const askPage = (body, end = '') => shell('Ask', `<div class="g-ask">${bar('Ask', end)}<div class="g-view"><p class="g-sub g-honest">Works offline. Ask about days, hours and people, or tell me what to write down.</p>${body}</div></div>${composer()}`)
const starter = (icon, t, s) => row({ lead: `<span class="g-start-i">${ic(icon)}</span>`, title: t, sub: s, tag: 'button' })
/* First visit, and after "Clear": one example of each thing it can do, taken from your own day */
S.asknew = () => ({ day: 'thu', html: askPage(`<p class="g-voice g-start">What do you need to know, Sam?</p>${rows([
  starter('clock', 'When should I ask Dana for more budget?', 'Find a time'), starter('check', 'Get me ready for my 3 pm', 'Get ready for a meeting'),
  starter('people', 'How does Linh like to be asked?', 'Look someone up'), starter('note', 'Note on Linh: keys on the 28th', 'Write something down')])}`) })
const timeCard = rs => `<div class="g-card g-acard">${rows(rs)}</div>`
const draft = (kind, text, more = '') => `<div class="g-card g-draft"><p class="g-sub">${kind}</p><p class="g-voice">${text}</p>${more}<div class="g-btns">${btn('Save', 'is-small')}${btn('Change', 'is-quiet is-small')}</div></div>`
S.ask = () => { const n = G.dana.next, then = G.dana.shared[1]; return { day: 'thu', html: askPage(`<div class="g-talk">
${mine('When should I ask Dana for more budget?')}
${says('You meet Dana today at 3, and that is your best hour. Ask then. If today is not right, Tuesday is next.', timeCard([row({ lead: sw(n.hour.kind), title: n.when, sub: n.title, end: chev, tag: 'a' }), row({ lead: sw('good'), title: then.when, sub: 'Good for both of you', end: ib('add', 'Add to calendar') })]))}
${mine('Note on Linh: keys on the 28th')}
${says('I will keep this with Linh.', draft('Note for Linh', 'Keys on the 28th', `<div class="g-rows">${row({ title: 'Show it again on 28 January', end: toggle('Show it again on 28 January', true) })}</div>`))}
<div class="g-chips g-nextq">${['What do I say to Dana first?', 'How is Monday?', 'Who should I write to?'].map(t => chip(t)).join('')}</div></div>`, ib('more', 'More')) } }
/* When it does not know: say so once, offer three things that work */
S.asklost = () => { const n = G.counts; return { day: 'thu', html: askPage(`<div class="g-talk">
${mine('Will I win the lottery?')}
${says('I can\'t tell you that, and nobody else can. I know good hours, the people you added and what you wrote down.', `<div class="g-chips">${['When is my best hour today?', 'What is open with Dana?', 'What do you know about me?'].map(t => chip(t)).join('')}</div>`)}
${mine('What do you know about me?')}
${says(`Your birthday, your birth time within an hour, ${n.people} people, ${n.meetings} meetings and ${n.goals} goals. All of it stays on this phone.`, timeCard([row({ title: G.me.born, sub: 'Told by you', end: chev, tag: 'a' }), row({ title: `You rated ${n.rated} of the last 14 days`, sub: G.record.line, end: chev, tag: 'a' })]))}</div>`, ib('more', 'More')) } }
