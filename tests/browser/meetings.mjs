import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { configure, open, shutdown } from './harness.mjs'

const sample=JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json',import.meta.url),'utf8'))
const line='Budget review with Minh tomorrow 2:30pm for 30 min'
const dialog=t=>t.page.getByRole('dialog')
const button=(t,name)=>dialog(t).getByRole('button',{name,exact:true})
async function sheet(t,name,id=null,values={}) { await t.call('openSheet',name,id,values); await dialog(t).waitFor() }
async function use(options,check) {
  const t=await open(options)
  try {
    if(process.argv.includes('--kb')) await t.page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>534});visualViewport.dispatchEvent(new Event('resize'))})
    await check(t);assert.deepEqual(t.errors,[])
  } finally { await t.close() }
}
function event(uid,title,start,end,extra='') { return `BEGIN:VEVENT\r\nUID:${uid}\r\nDTSTAMP:20270107T000000Z\r\nSUMMARY:${title}\r\nDTSTART:${start}\r\nDTEND:${end}\r\n${extra}END:VEVENT\r\n` }
const ics=events=>`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nX-WR-CALNAME:Work\r\n${events}END:VCALENDAR\r\n`
const file=(t,name,text)=>dialog(t).locator('input[type=file]').setInputFiles({name,mimeType:name.endsWith('.zip')?'application/zip':'text/calendar',buffer:Buffer.isBuffer(text)?text:Buffer.from(text)})
function zip(files) {
  const locals=[],central=[];let offset=0
  for(const [name,text] of files) {
    const n=Buffer.from(name),data=Buffer.from(text),packed=deflateRawSync(data);let crc=0xffffffff
    for(const byte of data){crc^=byte;for(let j=0;j<8;j++)crc=crc&1?0xedb88320^(crc>>>1):crc>>>1}crc=(crc^0xffffffff)>>>0
    const l=Buffer.alloc(30),c=Buffer.alloc(46)
    l.writeUInt32LE(0x04034b50);l.writeUInt16LE(20,4);l.writeUInt16LE(2048,6);l.writeUInt16LE(8,8);l.writeUInt32LE(crc,14);l.writeUInt32LE(packed.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(n.length,26)
    c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(2048,8);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(packed.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42)
    locals.push(l,n,packed);central.push(c,n);offset+=30+n.length+packed.length
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16)
  return Buffer.concat([...locals,directory,end])
}

export const checks={
  async sentence(){await use({at:'#/today?sheet=meeting'},async t=>{
    await dialog(t).getByLabel('Say it the way you would write it to a friend').fill('Standup every Monday 9am')
    await dialog(t).getByText('GURU adds this one. Repeating meetings come in with your calendar.',{exact:true}).waitFor()
    await button(t,'Save meeting').press('Enter')
    await t.page.waitForFunction(()=>!document.querySelector('[role=dialog]'))
    const standups=(await t.stored()).meetings.filter(m=>m.title==='Standup')
    assert.equal(standups.length,1);assert.equal(standups[0].start,'2027-01-11T17:00:00.000Z')
    await sheet(t,'meeting')
    await dialog(t).getByLabel('Say it the way you would write it to a friend').fill(line)
    await dialog(t).getByText('Budget review',{exact:true}).waitFor()
    await button(t,'Change title').press('Enter')
    await dialog(t).getByLabel('Meeting title').fill('Budget for phase two')
    await button(t,'Done').press('Enter')
    await dialog(t).getByLabel('Say it the way you would write it to a friend').fill(line+' at room 4')
    await dialog(t).getByText('room 4',{exact:true}).waitFor()
    assert.equal(await dialog(t).getByText('Budget for phase two',{exact:true}).count(),1)
    await button(t,'Save meeting').press('Enter')
    await t.page.waitForFunction(()=>!document.querySelector('[role=dialog]'))
    const data=await t.stored(),meeting=data.meetings.find(m=>m.title==='Budget for phase two')
    assert.ok(meeting);assert.equal(meeting.place,'room 4');assert.deepEqual(meeting.attendeeIds,['minh']);assert.equal(meeting.start,'2027-01-08T22:30:00.000Z')
    await sheet(t,'prep',meeting.id);await dialog(t).getByRole('button',{name:/^Change the meeting/}).press('Enter')
    await button(t,'Change title').press('Enter');await dialog(t).getByLabel('Meeting title').fill('Revised budget');await dialog(t).getByLabel('Meeting title').press('Enter')
    assert.equal((await t.stored()).meetings.find(m=>m.id===meeting.id).title,'Revised budget')
    await sheet(t,'meeting',meeting.id);await button(t,'Delete the meeting').press('Enter')
    assert.ok(!(await t.stored()).meetings.some(m=>m.id===meeting.id))
    await t.page.getByRole('button',{name:'Undo',exact:true}).press('Enter')
    assert.equal((await t.stored()).meetings.find(m=>m.id===meeting.id).title,'Revised budget')
  })},
  async sentenceTyping(){
    const data=structuredClone(sample)
    data.people.push({...structuredClone(data.people[0]),id:'may',name:'May Lee',notes:[],followUps:[]})
    await use({data,width:390,clock:true,at:'#/today?sheet=meeting'},async t=>{
    const entries=[
      ['họp thứ 2 3:30pm','họp','2027-01-11','15:30',30,'',[]],
      ['tái khám 6 tháng sau 9h sáng','tái khám','2027-07-07','09:00',30,'',[]],
      ['học trong 45 phút tối nay 8h','học','2027-01-07','20:00',45,'',[]],
      ['move our call from 3 to 4 tomorrow','move our call','2027-01-08','16:00',30,'',[]],
      ['call Dana in 2 and a half hours','call Dana','2027-01-07','16:38',30,'',['dana']],
      ['nhac viec sau 30 phut','nhac viec','2027-01-07','14:38',30,'',[]],
      ['shift review with Dana from Monday to Friday 11am','shift review','2027-01-08','11:00',30,'',['dana']],
      ['doi lich voi Minh tu 2h sang 4h chieu mai','doi lich','2027-01-08','16:00',30,'',['minh']],
      ['review w Priya & May 3pm','review','2027-01-07','15:00',30,'',['priya','may']],
      ['meeting at the end of the day tomorrow with Dana','meeting','2027-01-08','15:30',30,'',['dana']],
      ['dentist two weeks from today at 3','dentist','2027-01-21','15:00',30,'',[]],
      ['coffee with Dana late afternoon tomorrow','coffee','2027-01-08','16:45',30,'',['dana']],
      ['hop voi Dana chieu muon mai','hop','2027-01-08','16:45',30,'',['dana']],
      ['hop Q2 launch 2h-4h chieu thu 3','hop Q2 launch','2027-01-12','14:00',120,'',[]],
      ['call the bank this morning','call the bank','2027-01-07','07:00',30,'',[]],
      ['hop voi Dana thu 2 3h chieu','hop','2027-01-11','15:00',30,'',['dana']],
      ['doi lich hop voi Minh sang 4h chieu mai','doi lich hop','2027-01-08','16:00',30,'',['minh']],
      ['drinks tonight after 9','drinks','2027-01-07','21:00',60,'',[]],
      ['push the 1:1 with Priya to 2pm tomorrow','push the 1:1','2027-01-08','14:00',30,'',['priya']],
      ['Budget review with Minh tomorrow 2:30pm for 30 min','Budget review','2027-01-08','14:30',30,''],
      ['lunch w dana fri noon','lunch','2027-01-08','12:00',60,''],
      ['Tomorrow 3pm kickoff with Dana','Kickoff','2027-01-08','15:00',30,'',['dana']],
      ['3h chiều mai họp với Minh','Họp','2027-01-08','15:00',30,'',['minh']],
      ['Call May tomorrow at 3pm','Call May','2027-01-08','15:00',30,'',['may']],
      ['Q1 review Thu, Jan 14 at ten thirty','Q1 review','2027-01-14','10:30',30,''],
      ['Call with Priya tomorrow 10:30a on Zoom','Call','2027-01-08','10:30',30,'Zoom'],
      ['Review "March 3" tomorrow 09:15','Review "March 3"','2027-01-08','09:15',30,''],
      ['Họp với Minh 3 giờ chiều mai','Họp','2027-01-08','15:00',30,''],
      ['Họp 3h-4h chiều mai','Họp','2027-01-08','15:00',60,''],
      ['Ăn trưa với Linh ngày mai 12h','Ăn trưa','2027-01-08','12:00',60,''],
      ['hop voi Minh thu 2 luc 14h','hop','2027-01-11','14:00',30,'',['minh']],
      ['meeting voi sep Dana thu 2 tuan sau luc 9h','meeting','2027-01-11','09:00',30,'',['dana']],
      ['meeting voi Dana 3h chieu mai o phong 204','meeting','2027-01-08','15:00',30,'phong 204',['dana']],
    ]
    const input=dialog(t).getByLabel('Say it the way you would write it to a friend')
    await input.waitFor()
    await dialog(t).evaluate(el=>el.offsetHeight)
    await t.page.evaluate(()=>document.fonts.ready)
    await t.page.clock.pauseAt(await t.page.evaluate(()=>new Date(Date.now()+1000)))
    for(const [text,title,date,time,minutes,place,people] of entries) {
      await input.fill('')
      await t.page.clock.runFor(600)
      const before=await dialog(t).locator('.g-gots').evaluate(el=>({text:el.innerText,top:el.getBoundingClientRect().top}))
      // Advance the phone clock between keystrokes: the 240 ms pause owns the parse.
      for(const char of text) {
        await input.pressSequentially(char)
        await t.page.clock.runFor(150)
        assert.equal(await dialog(t).locator('.g-gots').innerText(),before.text,'rows changed in the middle of typing '+text)
        assert.equal(await dialog(t).locator('.g-gots').evaluate(el=>el.getBoundingClientRect().top),before.top,'rows moved in the middle of typing '+text)
      }
      await t.page.clock.runFor(600)
      assert.equal(await dialog(t).locator('.g-got').nth(0).locator('b').innerText(),title)
      assert.equal(await dialog(t).locator('.g-got').nth(3).locator('b').innerText(),place||'Add a place')
      const draft=await t.page.evaluate(()=>JSON.parse(localStorage.getItem('guru.draft.meeting:new')))
      assert.deepEqual({date:draft.date,time:draft.time,minutes:Number(draft.minutes)},{date,time,minutes})
      if(people) assert.deepEqual(draft.attendeeIds,people)
      assert.deepEqual(Object.keys(draft).sort(),['line','title','attendeeIds','date','time','minutes','place','manual','newName','role'].sort())
    }
    await t.page.clock.resume()
    await t.audit('sentence-typing-390')
  })},
  async better(){await use({at:'#/today?sheet=meeting'},async t=>{
    await dialog(t).getByLabel('Say it the way you would write it to a friend').fill(line)
    await button(t,'Move to 3\u00a0pm').waitFor();await button(t,'Move to 3\u00a0pm').press('Enter')
    assert.equal(await dialog(t).getByRole('button',{name:/Move to/}).count(),0)
    await button(t,'Save meeting').press('Enter')
    assert.equal((await t.stored()).meetings.find(m=>m.title==='Budget review').start,'2027-01-08T23:00:00.000Z')
  })},
  async prepDebrief(){await use({at:'#/today?sheet=prep:m1'},async t=>{
    assert.equal(await dialog(t).getByLabel('How did it go?',{exact:true}).count(),0)
    const first=await dialog(t).locator('blockquote').innerText();await button(t,'Try another').press('Enter');assert.notEqual(await dialog(t).locator('blockquote').innerText(),first)
    await button(t,'Change your goal').press('Enter');await dialog(t).getByLabel('What do you want from this?').fill('Agree one date');await dialog(t).getByLabel('What do you want from this?').press('Enter')
    assert.equal((await t.stored()).meetings.find(m=>m.id==='m1').goal,'Agree one date')
    await t.move('2027-01-07T15:10:00-08:00')
    await dialog(t).getByLabel('Write down what matters').fill('Dana agreed to one table.')
    await t.page.reload();await dialog(t).getByLabel('Write down what matters').waitFor();assert.equal(await dialog(t).getByLabel('Write down what matters').inputValue(),'Dana agreed to one table.')
    await t.move('2027-01-07T15:31:00-08:00')
    await button(t,'Mixed').press('Enter')
    await dialog(t).getByLabel('Anything to remember?').waitFor();assert.equal(await dialog(t).getByLabel('Anything to remember?').inputValue(),'Dana agreed to one table.')
    await t.page.waitForFunction(()=>document.querySelector('[role=dialog] .g-answer[aria-pressed=true]')?.textContent.trim()==='Mixed')
    await dialog(t).getByRole('textbox',{name:'Something to do next?',exact:true}).fill('Send Dana the table')
    await button(t,'Monday').press('Enter');await button(t,'Save').press('Enter')
    const data=await t.stored(),person=data.people.find(p=>p.id==='dana'),meeting=data.meetings.find(m=>m.id==='m1')
    assert.equal(meeting.outcome,'mixed');assert.ok(['best','good','even','careful'].includes(meeting.said));assert.equal(person.notes.find(n=>n.meetingId==='m1').text,'Dana agreed to one table.');assert.equal(person.followUps.find(f=>f.meetingId==='m1').due,'2027-01-11')
    await t.go('#/people/dana');await t.page.locator('.g-note-text').getByText('Dana agreed to one table.',{exact:true}).waitFor();await t.page.getByText('Send Dana the table',{exact:true}).waitFor()
    await sheet(t,'debrief','m1');await dialog(t).getByLabel('Anything to remember?').fill('Updated table note');await button(t,'Save').press('Enter')
    const edited=(await t.stored()).people.find(p=>p.id==='dana');assert.equal(edited.notes.filter(n=>n.meetingId==='m1').length,1);assert.equal(edited.followUps.filter(f=>f.meetingId==='m1').length,1)
    await t.page.locator('.g-note-text').getByText('Updated table note',{exact:true}).waitFor();assert.equal(await t.page.locator('.g-note-text').getByText('Dana agreed to one table.',{exact:true}).count(),0)
  })},
  async calendar(){await use({at:'#/today?sheet=calendar-in'},async t=>{
    const series=event('weekly','Weekly planning','20270111T170000Z','20270111T180000Z','RRULE:FREQ=WEEKLY;COUNT=3\r\nATTENDEE;CN=Priya Natarajan:mailto:priya@example.com\r\n')
    await file(t,'work.ics',ics(series));await button(t,'Save 3 meetings').waitFor();await button(t,'Save 3 meetings').press('Enter')
    assert.equal((await t.stored()).meetings.filter(m=>m.source?.uid==='weekly').length,3)
    assert.deepEqual((await t.stored()).meetings.find(m=>m.source?.uid==='weekly').attendeeIds,['priya'])
    await sheet(t,'calendar-in');await file(t,'work.ics',ics(series));await dialog(t).getByText('Nothing new in this file.',{exact:true}).waitFor();await button(t,'Close').last().press('Enter')
    const changed=ics(series+event('weekly','Weekly planning','20270118T180000Z','20270118T190000Z','RECURRENCE-ID:20270118T170000Z\r\nSEQUENCE:1\r\n')+event('weekly','Weekly planning','20270125T170000Z','20270125T180000Z','RECURRENCE-ID:20270125T170000Z\r\nSTATUS:CANCELLED\r\nSEQUENCE:1\r\n'))
    await sheet(t,'calendar-in');await file(t,'work.ics',changed);await button(t,'Save 2 meetings').waitFor();await button(t,'Save 2 meetings').press('Enter')
    const meetings=(await t.stored()).meetings.filter(m=>m.source?.uid==='weekly');assert.equal(meetings.length,3);assert.equal(meetings.filter(m=>m.cancelled).length,1);assert.ok(meetings.some(m=>m.start==='2027-01-18T18:00:00.000Z'))
    await sheet(t,'calendar-in')
    await file(t,'calendars.zip',zip([['Work.ics',ics(event('one','Work calendar','20270112T170000Z','20270112T180000Z'))],['Gia đình.ics',ics(event('two','Family calendar','20270113T170000Z','20270113T180000Z'))]]))
    await dialog(t).getByRole('group',{name:'Which calendar?',exact:true}).waitFor();await button(t,'Gia đình').press('Enter');await dialog(t).getByRole('checkbox',{name:'Family calendar'}).waitFor();assert.equal(await dialog(t).getByRole('checkbox',{name:'Work calendar'}).count(),0)
    await button(t,'Save 1 meeting').press('Enter');assert.equal((await t.stored()).meetings.filter(m=>m.source?.uid==='two').length,1)
    await sheet(t,'calendar-in');await file(t,'day.ics',ics('BEGIN:VEVENT\r\nUID:day\r\nDTSTAMP:20270107T000000Z\r\nSUMMARY:Day off\r\nDTSTART;VALUE=DATE:20270112\r\nDTEND;VALUE=DATE:20270113\r\nEND:VEVENT\r\n'))
    await dialog(t).getByText('Left out: 1 all-day event',{exact:true}).waitFor()
  })},
  async peopleAndDrafts(){const data=structuredClone(sample);data.meetings.find(m=>m.id==='yesterday').attendeeIds=[]
    await use({data,at:'#/today?sheet=debrief:yesterday'},async t=>{
      await button(t,'Well').press('Enter');assert.equal(await dialog(t).getByLabel('Anything to remember?').count(),0)
      await dialog(t).getByRole('group',{name:'Who was there?',exact:true}).getByRole('button',{name:/Priya/}).press('Enter')
      await dialog(t).getByLabel('Anything to remember?').fill('Keep the chosen attendees');await button(t,'Save').press('Enter')
      const saved=await t.stored();assert.deepEqual(saved.meetings.find(m=>m.id==='yesterday').attendeeIds,['priya']);assert.ok(saved.people.find(p=>p.id==='priya').notes.some(n=>n.text==='Keep the chosen attendees'))
    })
    const group=structuredClone(sample);group.meetings.find(m=>m.id==='yesterday').attendeeIds=['dana','minh','priya']
    await use({data:group,at:'#/today?sheet=debrief:yesterday'},async t=>{
      await button(t,'Hard').press('Enter');await dialog(t).getByRole('textbox',{name:'Something to do next?',exact:true}).fill('One recipient')
      const recipients=dialog(t).getByRole('group',{name:'Who is the next step for?',exact:true});await recipients.getByRole('button',{name:'Dana',exact:true}).press('Enter');await recipients.getByRole('button',{name:'Minh',exact:true}).press('Enter');await button(t,'Save').press('Enter')
      assert.deepEqual((await t.stored()).people.filter(p=>p.followUps.some(f=>f.text==='One recipient')).map(p=>p.id),['priya'])
    })
    const names=structuredClone(sample);names.people.push({...structuredClone(names.people.find(p=>p.id==='minh')),id:'another-minh',name:'Minh Le'})
    await use({data:names,at:'#/today?sheet=meeting'},async t=>{
      await dialog(t).getByLabel('Say it the way you would write it to a friend').fill(line)
      await dialog(t).getByText('Which Minh?',{exact:true}).waitFor();await button(t,'Minh Tran').press('Enter')
      await dialog(t).getByLabel('Say it the way you would write it to a friend').fill('Coffee with Kim tomorrow 3pm')
      await button(t,'Add Kim').waitFor();await button(t,'Add Kim').press('Enter');await button(t,'Coworker').press('Enter')
      await t.page.reload();await dialog(t).getByLabel('Name',{exact:true}).waitFor();assert.equal(await dialog(t).getByLabel('Name',{exact:true}).inputValue(),'Kim');assert.equal(await button(t,'Coworker').getAttribute('aria-pressed'),'true')
      await button(t,'Add Kim').press('Enter');await t.page.waitForFunction(()=>JSON.parse(localStorage.getItem('guru.data.v2')).people.some(p=>p.name==='Kim'&&p.role==='coworker'))
      await button(t,'Save meeting').press('Enter');const saved=await t.stored(),kim=saved.people.find(p=>p.name==='Kim');assert.ok(saved.meetings.some(m=>m.attendeeIds.includes(kim.id)))
    })
  },
  async meetingAddresses(){
    for(const width of [320,390,768,1280])for(const theme of ['light','dark'])await use({width,theme},async t=>{
      for(const name of ['meeting','prep','debrief','calendar-in']) {
        await sheet(t,name);await t.audit(`${name}-${theme}-${width}`);await button(t,'Close').first().press('Escape')
        if(name!=='calendar-in'){await sheet(t,name,'gone');await dialog(t).getByText('This meeting is no longer here.',{exact:true}).waitFor();await button(t,'Close').first().press('Escape')}
      }
    })
  },
  async meetingStress(){
    const empty=structuredClone(sample);delete empty.profile.birth;empty.people=[];empty.meetings=[]
    await use({data:empty,width:320,at:'#/today?sheet=meeting'},async t=>{
      await button(t,'Save meeting').press('Enter');await dialog(t).getByLabel('Meeting title').waitFor()
      assert.equal(await dialog(t).getByLabel('Meeting title').evaluate(el=>el===document.activeElement),true)
      await dialog(t).getByLabel('Meeting title').fill('A'.repeat(90));await dialog(t).getByLabel('Meeting title').press('Enter')
      const meeting=(await t.stored()).meetings[0];assert.equal(meeting.title.length,90)
      await sheet(t,'prep',meeting.id);assert.equal(await dialog(t).locator('.g-hour').count(),0);await t.audit('prep-no-birthday')
    })
    const full=structuredClone(sample)
    full.people=Array.from({length:30},(_,i)=>({...structuredClone(sample.people[i%sample.people.length]),id:'person-'+i,name:'Nguyễn Hoà '+i,notes:[],followUps:[]}))
    full.meetings=Array.from({length:12},(_,i)=>({id:'meeting-'+i,title:i===0?'A'.repeat(90):'Planning '+i,start:`2027-01-08T${String(i+10).padStart(2,'0')}:00:00.000Z`,minutes:30,attendeeIds:full.people.slice(0,4).map(p=>p.id)}))
    await use({data:full,width:320,at:'#/today?sheet=meeting:meeting-0'},async t=>{await t.audit('meeting-crowded');await button(t,'Change people').press('Enter');await t.audit('meeting-crowded-people')})
  },
}

// Also runs on its own so --kb belongs to this slice, not to the shared runner.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { serveApp } = await import('./server.mjs'), web = await serveApp()
  configure(web.url)
  try { for (const [name,check] of Object.entries(checks)) { if (!process.env.CHECKS || process.env.CHECKS.split(',').includes(name)) await check() } }
  finally { await shutdown(); await web.stop() }
}
