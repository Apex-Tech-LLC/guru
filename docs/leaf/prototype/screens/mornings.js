/* The next 30 days as one calendar file: what is in it, in one sentence, and how it gets into the calendar on this device.
   ?v=open: the choices unfolded   again: an earlier file still runs   done: the file is out   ios, doneios: on an iPhone   google, donegoogle, computer: at a desk */
const FILE30 = 'guru-30-days.ics'
const STEPS30 = {
  phone: [['save', 'Open the file', `It is in your downloads: ${FILE30}`], ['add', 'Choose your calendar app', 'Then tap “Add all” or “Import”.']],
  ios: [['save', 'Choose “Save to Files”', 'On the page that opens when you tap the button below.'], ['open', 'Open the Files app', `Tap “${FILE30}” there.`], ['add', 'Tap “Add All” at the top', 'Then choose a calendar and tap “Done”.']],
  google: [['save', 'The file goes to your downloads', `It is called ${FILE30}.`], ['bell', 'Choose a calendar in the settings of Google Calendar', 'Under “Event notifications” add one with 0 minutes. Google may leave out the reminders of the file.'], ['open', 'Open “Import & export” there', 'Choose “Select file from your computer”, then the same calendar, then “Import”.']],
  computer: [['save', 'Open the file from your downloads', `It is called ${FILE30}.`], ['add', 'Choose a calendar there', 'Your calendar app asks before it adds anything.']],
}
const HINT30 = {
  phone: 'Does no calendar app take the file? On a computer Google Calendar does: Settings, then “Import & export”.',
  ios: 'Files shows only text? Mail the file to yourself and tap it there.',
  computer: 'Do you use Outlook in the browser? There choose “Add calendar”, then “Upload from file”.',
}
const OWN30 = 'Put these events in a calendar of their own, for example “GURU”, with notifications on. Then you can hide or delete them all at once.'
/* out: the file is made, so the first step on an iPhone and at a desk is done */
const steps30 = (on, out) => `${steps(out && on !== 'phone' && on !== 'computer' ? STEPS30[on].slice(1) : STEPS30[on])}${out && on === 'google' ? `<div class="g-btns g-foot">${btn('Open Google Calendar', 'is-quiet is-small', 'open')}</div>` : ''}${HINT30[on] ? `<p class="g-sub g-foot">${HINT30[on]}</p>` : ''}<p class="g-sub g-foot">${OWN30}</p>`
/* The first morning of the file, as it will stand in the calendar. GURU's own note has no hour of its own: the browser or the server picks it */
const first30 = (iso, hour = true) => { const d = G.days[iso], best = d.windows.find(w => w.kind === 'best'); return `<div class="g-bell">${mini(iso, 'is-s')}<p><b>${d.kind}${best ? `, best ${best.when}` : ''}</b>${d.say}</p>${hour ? '<span>7 am</span>' : ''}</div>` }
S.calout = ({ v = '' } = {}) => {
  const out = v.startsWith('done'), on = ['ios', 'google', 'computer'].find(x => v.endsWith(x)) ?? 'phone', again = v === 'again'
  if (out) return { day: 'thu', html: S.me().html + sheet('30 days in your calendar', `<p class="g-voice">The file is ready. Now bring it into your calendar.</p>${steps30(on, true)}`, `${btn('Done', 'is-wide')}<button class="g-link g-del">Make the file again</button>`) }
  const kinds = rows([sets('A note every morning', true, '7 am, with the kind of day and your best hour'), sets('Your best time of the day', false, `Tomorrow ${G.tomorrow.window.when}`), sets('Before meetings', true, '2 meetings, 30 minutes before'), sets('Birthdays', true, '2 in these 30 days'), sets('Follow-ups', true, 'Mom, 10 January'), sets('Dates to remember', true, 'Memorial day for Grandfather, 17 January')])
  return { day: 'thu', html: S.me().html + sheet('30 days in your calendar', `<p>One file with your next 30 days. Your calendar can then remind you, even when GURU is closed.</p>
${first30(again ? '2027-01-10' : G.tomorrow.date)}
${again ? form(group('When should it start?', `<div class="g-chips">${chip('10 January', true)}${chip('Tomorrow')}</div>`, 'Your last file ends on 9 January.')) : ''}
<p${again ? ' class="g-foot"' : ''}>${again ? '30 mornings, 1 meeting, 1 birthday, 1 follow-up and 1 date to remember, from 10 January to 8 February.' : '30 mornings, 2 meetings, 2 birthdays, 1 follow-up and 1 date to remember, from 8 January to 6 February.'} It shows your plan as it is today.</p>
${fold('Choose what goes in', kinds + form(group('How long before?', `<div class="g-chips">${['10 minutes', '30 minutes', '1 hour'].map((t, i) => chip(t, i === 1)).join('')}</div>`)), v === 'open')}
${sec('How it gets into your calendar', steps30(on))}`, `${btn('Make the file', 'is-wide', 'save')}${on === 'ios' ? '<p class="g-sub g-mid">Then choose “Save to Files”.</p>' : ''}`) }
}
