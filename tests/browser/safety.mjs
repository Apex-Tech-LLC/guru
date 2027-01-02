import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { open } from './harness.mjs'
import { serveApp } from './server.mjs'

const sample = JSON.parse(readFileSync(new URL('../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'))
const PHONE = 'Mozilla/5.0 (Linux; Android 16; Mobile) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36'
const unread = '{"version":2,"people":[{"na'
const newer = JSON.stringify({...sample,version:99,settings:{...sample.settings,ai:{key:'private-key'},serverToken:'private-token'}})
const dialog = t => t.page.getByRole('dialog')
const backup = async (t, name) => {
  const download = t.page.waitForEvent('download')
  await t.page.getByRole('button', {name,exact:true}).click()
  const file = await download
  return readFileSync(await file.path(),'utf8')
}
const broken = t => {
  for (let i=t.errors.length-1;i>=0;i--) if (/^(?:script: A test page failed$|console: Error: A test page failed(?:\n|$))/.test(t.errors[i])) t.errors.splice(i,1)
}
async function withApp(options, check) { const t=await open({userAgent:PHONE,...options}); try { await check(t) } finally { await t.close() } }
const waitSaved = (t, text) => t.page.waitForFunction(text => localStorage.getItem('guru.data.v2')?.includes(text),text)
const keyboard = async (t, name) => { const button=t.page.getByRole('button',{name,exact:true});await button.focus();await t.page.keyboard.press('Enter') }
const loadErrors = t => {
  for(let i=t.errors.length-1;i>=0;i--)if (/^(?:request: .*\/(?:People|Welcome)-[^/]+\.js$|console: Failed to load resource: net::ERR_FAILED$|console: PartLoadError: A part of GURU did not load\.(?:\n|$))/.test(t.errors[i]))t.errors.splice(i,1)
}
async function strong(t, selector, expected, buttons) {
  const foot=t.page.locator(selector)
  const actions=await foot.locator('button').evaluateAll(nodes=>nodes.map(node=>({text:node.textContent.trim(),strong:node.classList.contains('g-btn')&&!node.classList.contains('is-quiet')})))
  assert.deepEqual(actions.map(action=>action.text),buttons)
  assert.deepEqual(actions.filter(action=>action.strong).map(action=>action.text),[expected])
}

export const checks = {
  async screenLoadFailure() {
    for (const name of ['People','Welcome']) for (const way of name === 'People' ? ['tabs','reload'] : ['reload']) {
      const file=`**/${name}-*.js`
      await withApp({block:file,at:name==='People'?'#/people':'#/welcome/1',...(name==='Welcome'?{beta:{unlocked:true,onboarded:false}}:{})},async t=>{
        await t.page.getByRole('heading',{name:'Reload to continue',exact:true}).waitFor()
        await t.page.getByText('A part of GURU did not load. What you saved is still here.',{exact:true}).waitFor()
        assert.equal(await t.page.getByRole('navigation',{name:'Main'}).count(),name==='People'?1:0)
        await strong(t,name==='People'?'.g-halt-foot':'.g-step-f','Reload',['Reload'])
        // Include the idle preloader; a failed render must then stop requesting its file.
        await t.page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,350)))
        const before=t.blockedRequests;assert.ok(before>0&&before<=3,'a bounded initial load and preload')
        await t.page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,350)))
        assert.equal(t.blockedRequests,before,'the failed page stops asking for its file')
        loadErrors(t);await t.audit('failed '+name+' load')
        await t.context.unroute(file)
        if(way==='tabs') {
          await t.page.getByRole('link',{name:/Today$/}).click()
          await t.page.getByRole('heading',{name:'Today',exact:true}).waitFor()
          await t.page.getByRole('link',{name:'People',exact:true}).click()
        } else await keyboard(t,'Reload')
        await t.page.getByRole('heading',{name:name==='People'?'People':`Nice to meet you, ${sample.profile.name.split(/\s+/)[0]}.`,exact:true}).waitFor()
        loadErrors(t);await t.audit('retried '+name+' load')
      })
    }
  },
  async twoTabsUpdate() {
    const web=await serveApp({versioned:true})
    try {
      await withApp({url:web.url},async t=>{
        await t.page.evaluate(async()=>{await navigator.serviceWorker.ready})
        await t.page.reload();await t.page.waitForFunction(()=>!!navigator.serviceWorker.controller)
        assert.equal(await t.page.getByText('A new version is ready.',{exact:true}).count(),0,'first installation is quiet')
        const requested=[];t.page.on('request',request=>requested.push(request.url()))
        const other=await t.tab('#/people?sheet=note&with=linh')
        try {
          await other.page.getByRole('dialog',{name:'A note'}).waitFor()
          await other.page.getByLabel('Note',{exact:true}).fill('Half a note while the other tab updates')
          const token=await other.page.evaluate(()=>window.__pageIdentity=Math.random())
          web.advance()
          await t.page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()})
          await t.page.getByText('A new version is ready.',{exact:true}).waitFor({timeout:15000})
          await other.page.getByText('A new version is ready.',{exact:true}).waitFor({timeout:15000})
          await t.page.locator('.g-toast').getByRole('button',{name:'Close',exact:true}).click()
          assert.equal(await t.page.getByText('A new version is ready.',{exact:true}).count(),0)
          await t.page.reload()
          await t.page.getByText('A new version is ready.',{exact:true}).waitFor()
          await keyboard(t,'Reload')
          await t.page.locator('meta[name="guru-check-version"][content="2"]').waitFor({state:'attached',timeout:15000}).catch(async error=>{
            const state=await t.page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();return {version:document.querySelector('meta[name="guru-check-version"]')?.content,controller:navigator.serviceWorker.controller?.state,active:r?.active?.state,waiting:r?.waiting?.state,installing:r?.installing?.state,words:document.querySelector('.g-toast')?.textContent}})
            throw new Error(error.message+' Worker state: '+JSON.stringify(state)+' Errors: '+t.errors.join(' | '))
          })
          await t.call('preloadSheet','why')
          assert.ok(requested.some(url=>url.includes('WhySheet-check-v2.js')),'the updated tab loads the renamed lazy part')
          assert.equal(await other.page.evaluate(()=>window.__pageIdentity),token,'the other tab never reloaded')
          assert.equal(await other.page.getByLabel('Note',{exact:true}).inputValue(),'Half a note while the other tab updates')
          assert.deepEqual(await other.page.evaluate(()=>JSON.parse(localStorage.getItem('guru.draft.note:linh'))),{text:'Half a note while the other tab updates',who:'linh',again:false},'the draft holds the words and whom the note is kept with')
          await other.page.getByRole('button',{name:'Reload',exact:true}).click()
          await other.page.locator('meta[name="guru-check-version"][content="2"]').waitFor({state:'attached'})
          assert.equal(await other.page.getByLabel('Note',{exact:true}).inputValue(),'Half a note while the other tab updates')
          await other.page.getByText('You started this earlier.',{exact:true}).waitFor()
          assert.deepEqual(other.errors,[])
          // Another release is found only by the shared clock, with no explicit registration.update call.
          web.advance()
          await t.move('2027-01-07T15:10:00-08:00',{sleep:true})
          await t.page.getByText('A new version is ready.',{exact:true}).waitFor({timeout:15000})
          await other.page.getByLabel('Note',{exact:true}).fill('Still writing in the second tab')
          await keyboard(t,'Reload')
          await t.page.locator('meta[name="guru-check-version"][content="3"]').waitFor({state:'attached',timeout:15000})
          assert.equal(await other.page.getByLabel('Note',{exact:true}).inputValue(),'Still writing in the second tab')
          await other.page.getByRole('button',{name:'Reload',exact:true}).click()
          await other.page.locator('meta[name="guru-check-version"][content="3"]').waitFor({state:'attached'})
          assert.equal(await other.page.getByLabel('Note',{exact:true}).inputValue(),'Still writing in the second tab')
          assert.deepEqual(other.errors,[])
          await t.audit('updated first tab')
        } finally { await other.close() }
      })
    } finally { await web.stop() }
  },
  async twoTabsEdit() {
    await withApp({at:'#/people?sheet=note&with=linh'},async t=>{
      await dialog(t).waitFor()
      const other=await t.tab('#/people?sheet=note&with=dana')
      try {
        await other.page.getByRole('dialog').waitFor()
        await t.page.getByLabel('Note',{exact:true}).fill('A note about Linh from one tab')
        await other.page.getByLabel('Note',{exact:true}).fill('A note about Dana from another tab')
        await dialog(t).getByRole('button',{name:'Save',exact:true}).click()
        await other.page.getByRole('dialog').getByRole('button',{name:'Save',exact:true}).click()
        await waitSaved(t,'A note about Dana from another tab')
        const data=await t.stored()
        assert.ok(data.people.find(p=>p.id==='linh').notes.some(n=>n.text==='A note about Linh from one tab'))
        assert.ok(data.people.find(p=>p.id==='dana').notes.some(n=>n.text==='A note about Dana from another tab'))
        assert.deepEqual(other.errors,[])
      } finally { await other.close() }
    })
  },
  async damagedFiles() {
    for (const [data,word] of [['{', 'The saved file ends in the middle of a word. This can happen when a phone runs out of space.'],['{"version":2, @}', 'A part in the middle of the saved file is damaged.'],['Not a GURU file', "What is saved here does not look like GURU's data."]]) await withApp({data},async t=>{
      await t.page.getByText('What GURU found',{exact:true}).click()
      await t.page.getByText(word,{exact:true}).waitFor()
    })
    for (const width of [390,1280]) {
      await withApp({width,data:unread},async t=>{
        await t.page.getByRole('heading',{name:'GURU could not read what was saved here.'}).waitFor()
        await t.page.getByText('What GURU found',{exact:true}).click()
        await t.page.getByText('The file holds everything you wrote here, so keep it to yourself.',{exact:true}).waitFor()
        assert.equal(await backup(t,'Save the original file'),unread)
        assert.equal(await t.stored(),unread)
        await keyboard(t,'Restore a backup');await dialog(t).waitFor();await t.page.keyboard.press('Escape');await dialog(t).waitFor({state:'detached'})
        await keyboard(t,'Start fresh')
        await t.page.getByRole('heading',{name:'Hello. Which day is yours?',exact:true}).waitFor()
        assert.ok(await t.page.evaluate(raw=>Object.entries(localStorage).some(([k,v])=>k.startsWith('guru.recovery.')&&v===raw),unread))
        await t.page.getByText('A fresh start. The old file is kept on this phone.',{exact:true}).waitFor()
        assert.equal(await t.page.locator('.g-toast').getByRole('button',{name:'Undo'}).count(),0)
      })
      await withApp({width,data:newer,session:{'guru.newer-looked':'previous-build'}},async t=>{
        await t.page.getByRole('heading',{name:'This was saved by a newer GURU.'}).waitFor()
        await t.page.getByText('Reload to get the newest version. What you saved stays where it is.',{exact:true}).waitFor()
        const text=await backup(t,'Save a backup first')
        assert.ok(!text.includes('private-key')&&!text.includes('private-token'))
        assert.equal(JSON.parse(text).version,99);assert.deepEqual(await t.stored(),JSON.parse(newer))
        await keyboard(t,'Reload')
        await t.page.getByText('GURU looked for a newer version and found none. Try again later. Your data stays here.',{exact:true}).waitFor({timeout:15000})
        assert.match(await t.page.evaluate(()=>sessionStorage.getItem('guru.newer-looked')),/^[a-f0-9]{7,}$/)
        await t.context.setOffline(true);await t.page.evaluate(()=>dispatchEvent(new Event('offline')))
        await t.page.getByText('You are offline. GURU needs the internet once to get the newest version.',{exact:true}).waitFor()
      })
    }
  },
  async fullAndDamaged() {
    const raw='{"version":2,"words":"'+'x'.repeat(1800)
    for (const width of [390,1280]) await withApp({width,data:raw,storage:'capacity'},async t=>{
      await keyboard(t,'Start fresh')
      await t.page.getByText('This phone is out of space. Save the original file first, then start fresh.',{exact:true}).waitFor()
      assert.equal(await t.stored(),raw)
      assert.equal(await backup(t,'Save the original file'),raw)
      await keyboard(t,'Start fresh')
      await t.page.getByRole('heading',{name:'Hello. Which day is yours?',exact:true}).waitFor()
      assert.equal((await t.stored()).version,2)
      assert.equal(await t.page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('guru.recovery.')).length),0)
    })
  },
  async failedSaves() {
    for (const width of [390,1280]) for (const storage of ['full','blocked-write']) {
      await withApp({width,storage,at:'#/people?sheet=note&with=linh'},async t=>{
        await dialog(t).waitFor()
        await t.page.getByLabel('Note',{exact:true}).fill('Words kept even when saving fails')
        await keyboard(t,'Save')
        assert.equal(await dialog(t).count(),1)
        await t.page.keyboard.press('Escape')
        await t.page.getByText("GURU can't save right now.",{exact:true}).waitFor()
        assert.ok((await t.page.locator('.g-banner').innerText()).includes(storage==='full'?'This phone is out of space.':"Your browser doesn't let GURU save here. A private window does that."))
        await t.page.evaluate(()=>document.querySelector('.g-app').style.setProperty('--top','21px'))
        await t.page.waitForFunction(()=>getComputedStyle(document.querySelector('.g-banner')).paddingTop==='33px')
        const inset=await t.page.evaluate(()=>[
          getComputedStyle(document.querySelector('.g-banner')).paddingTop,
          getComputedStyle(document.querySelector('.g-shell')).getPropertyValue('--top'),
        ])
        assert.deepEqual(inset,['33px','0px'],'the banner takes the safe inset once')
        await t.page.evaluate(()=>document.querySelector('.g-app').style.removeProperty('--top'))
        const file=JSON.parse(await backup(t,'Save a backup'))
        assert.ok(file.drafts.some(d=>JSON.stringify(d.value).includes('Words kept even when saving fails')))
        assert.ok(!(await t.stored()).people.find(p=>p.id==='linh').notes.some(n=>n.text==='Words kept even when saving fails'))
        await t.page.evaluate(()=>{window.__guruStorageMode='ok';document.dispatchEvent(new Event('visibilitychange'))})
        await t.page.getByText("GURU can't save right now.",{exact:true}).waitFor({state:'detached'})
        await t.call('openSheet','note',null,{with:'linh'});await dialog(t).waitFor()
        assert.equal(await t.page.getByLabel('Note',{exact:true}).inputValue(),'Words kept even when saving fails')
        await keyboard(t,'Save');await dialog(t).waitFor({state:'detached'})
        await waitSaved(t,'Words kept even when saving fails')
      })
    }
    await withApp({data:null,storage:'blocked'},async t=>{
      await t.page.getByText("GURU can't save right now.",{exact:true}).waitFor()
      assert.equal(await t.page.getByRole('button',{name:'Save a backup',exact:true}).count(),0)
    })
  },
  async crashPaths() {
    for (const name of ['People','Today','Welcome','Gate']) {
      await withApp({broken:`**/${name}-*.js`,at:name==='People'?'#/people':'#/today',...(name==='Welcome'?{beta:{unlocked:true,onboarded:false}}:name==='Gate'?{data:null}:{})},async t=>{
        await t.page.getByRole('heading',{name:'Something broke on this screen.',exact:true}).waitFor()
        assert.equal(await t.page.getByRole('navigation',{name:'Main'}).count(),['People','Today'].includes(name)?1:0)
        assert.equal(await t.page.getByRole('button',{name:'Go to Me',exact:true}).count(),name==='Today'?1:0)
        assert.equal(await t.page.getByRole('button',{name:'Save a backup',exact:true}).count(),name==='Gate'?0:1)
        await t.page.getByText('Tell us what happened',{exact:true}).click()
        const text=await t.page.locator('.g-report').innerText();assert.equal(text.split('\n').length,5)
        for(const value of ['Sam','1990-03-14','A test page failed'])assert.ok(!text.includes(value))
        await t.page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:text=>{window.__copiedReport=text;return Promise.resolve()}}}))
        await keyboard(t,'Copy');await t.page.getByRole('button',{name:'Copied.',exact:true}).waitFor();assert.equal(await t.page.evaluate(()=>window.__copiedReport),text)
        broken(t);await t.audit('copied crash report')
        await t.page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('Denied'))}}))
        await keyboard(t,'Copied.');await t.page.getByText('Copy it from here.',{exact:true}).waitFor()
        assert.equal(await t.page.evaluate(()=>getSelection().toString()),text)
        await t.audit('selected crash report')
        broken(t)
        if(name==='Gate')return
        if(name==='Welcome') {
          await keyboard(t,'Go to Today');await t.page.getByRole('heading',{name:'Today',exact:true}).waitFor()
          assert.equal(await t.page.evaluate(()=>JSON.parse(localStorage.getItem('guru.beta')).onboarded),true)
        } else {
          await keyboard(t,name==='Today'?'Go to Me':'Go to Today')
          await t.go(name==='People'?'#/people':'#/today')
          await t.page.getByText('It broke again. Save a backup, then try the other pages.',{exact:true}).waitFor()
          broken(t)
        }
      })
    }
    const notSaved=structuredClone(sample);delete notSaved.settings.seen.opened
    await withApp({data:notSaved,storage:'full',broken:'**/People-*.js',at:'#/people'},async t=>{
      await t.page.getByText('Reloading usually helps. Save a backup first.',{exact:true}).waitFor()
      assert.equal(await t.page.locator('.g-halt-foot button').first().innerText(),'Save a backup')
      assert.equal(await t.page.getByRole('button',{name:'Reload',exact:true}).count(),1)
    })
    await withApp({broken:'**/WhySheet-*.js'},async t=>{
      await t.call('openSheet','why');await t.page.getByRole('dialog',{name:'Something broke here.'}).waitFor()
      assert.equal(await t.page.locator('.g-main h1').innerText(),'Today')
      await keyboard(t,'Reload').catch(()=>{})
      await t.page.getByRole('dialog',{name:'Something broke here.'}).waitFor()
      await t.page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).last().focus();await t.page.keyboard.press('Enter')
      await dialog(t).waitFor({state:'detached'});assert.equal(await t.page.locator('.g-main h1').innerText(),'Today')
    })
    await withApp({session:{__guru_break_app:'1'}},async t=>{
      await t.page.getByRole('heading',{name:'Something broke on this screen.',exact:true}).waitFor()
      assert.equal(await t.page.getByRole('navigation').count(),0)
      await t.page.getByText('Tell us what happened',{exact:true}).click();assert.ok((await t.page.locator('.g-report').innerText()).includes('GURU'))
    })
  },
  async crashActions() {
    for (const [label,options,expected,buttons] of [
      ['page normal',{},'Reload',['Reload','Go to Today','Save a backup']],
      ['page full',{storage:'full'},'Save a backup',['Save a backup','Go to Today','Reload']],
      ['page repeated',{session:{'guru.broke.people':'1'}},'Save a backup',['Save a backup','Go to Today','Reload']],
      ['sheet normal',{sheet:true},'Reload',['Reload','Close']],
      ['sheet full',{sheet:true,storage:'full'},'Save a backup',['Save a backup','Reload']],
      ['sheet repeated',{sheet:true,session:{'guru.broke.why':'1'}},'Save a backup',['Save a backup','Close']],
    ]) {
      const {sheet,...rest}=options, data=structuredClone(sample);delete data.settings.seen.opened
      await withApp({data,...rest,at:sheet?'#/today?sheet=why':'#/people',broken:sheet?'**/WhySheet-*.js':'**/People-*.js'},async t=>{
        await t.page.getByRole('heading',{name:sheet?'Something broke here.':'Something broke on this screen.',exact:true}).waitFor()
        await strong(t,sheet?'.g-sheet-f':'.g-halt-foot',expected,buttons)
        if(label==='sheet repeated')await t.page.getByText('It broke again. Save a backup. The rest of GURU still works.',{exact:true}).waitFor()
        if(!sheet&&expected==='Save a backup')assert.ok((await t.page.locator('.g-halt-foot').getByRole('button',{name:expected,exact:true}).getAttribute('class')).includes('is-wide'))
        broken(t);await t.audit(label)
        if(sheet) { await t.page.getByRole('button',{name:'Close',exact:true}).first().click();await dialog(t).waitFor({state:'detached'}) }
      })
    }
    await withApp({session:{__guru_break_app:'1'}},async t=>{
      await t.page.getByRole('heading',{name:'Something broke on this screen.',exact:true}).waitFor()
      assert.equal(await t.page.locator('.g-app').count(),1)
      assert.equal(JSON.parse(await backup(t,'Save a backup')).data.profile.name,sample.profile.name)
      await t.page.getByText('Your backup is in your downloads.',{exact:true}).waitFor()
      assert.equal(await t.page.locator('.g-toast').count(),1)
      broken(t);await t.audit('outer crash backup feedback')
    })
    await withApp({data:unread},async t=>{
      // A parser error whose message cannot be read breaks Recovery itself, inside App.
      await t.page.addInitScript(raw=>{
        const parse=JSON.parse
        JSON.parse=function(text,...args) {
          if(text===raw) {
            const error=new Error()
            Object.defineProperty(error,'message',{get(){throw new Error('A test page failed')}})
            throw error
          }
          return parse(text,...args)
        }
      },unread)
      await t.page.reload()
      await t.page.getByRole('heading',{name:'Something broke on this screen.',exact:true}).waitFor()
      assert.equal(await t.page.locator('.g-app').count(),1)
      assert.equal(await t.stored(),unread)
      broken(t);await t.audit('recovery crash inside App')
    })
  },
  async safetyWithLittleAndMuch() {
    const crowded=structuredClone(sample)
    crowded.people=Array.from({length:30},(_,i)=>({...structuredClone(sample.people[i%sample.people.length]),id:'crowded-'+i,name:i%2?'Nguyễn Thị Bích Ngọc':'A'.repeat(90)}))
    crowded.meetings=Array.from({length:12},(_,i)=>({...structuredClone(sample.meetings[0]),id:'many-'+i,title:'A'.repeat(90),personIds:[crowded.people[i].id]}))
    const empty={...structuredClone(sample),profile:{name:''},people:[],meetings:[],goals:[],dates:[]}
    for(const data of [empty,crowded])await withApp({width:320,data,broken:'**/People-*.js',at:'#/people'},async t=>{
      await t.page.getByRole('heading',{name:'Something broke on this screen.',exact:true}).waitFor()
      broken(t);await t.audit('crash with little or much data')
      await t.page.getByText('Tell us what happened',{exact:true}).click();await t.audit('report with little or much data')
      await t.page.getByRole('link',{name:'Me',exact:true}).focus();await t.page.keyboard.press('Enter')
      await t.page.getByRole('heading',{name:data.profile.name||'Me',exact:true}).waitFor()
    })
  },
  async outsideReport() {
    await withApp({},async t=>{
      await t.page.evaluate(()=>{const error=new TypeError('secret note about Sam');error.stack='TypeError: secret note about Sam\n at x ('+document.querySelector('script[type=module]').src+':12:34)';dispatchEvent(new ErrorEvent('error',{message:error.message,error,filename:'index.js'}))})
      const value=await t.page.evaluate(()=>sessionStorage.getItem('guru.last-error'))
      assert.ok(!value.includes('Sam')&&!value.includes('secret note'))
      assert.equal(JSON.parse(value).places.length,1);assert.equal('stack' in JSON.parse(value),false)
      await t.page.reload();assert.equal(await t.page.evaluate(()=>sessionStorage.getItem('guru.last-error')),value)
      await t.page.evaluate(()=>{
        dispatchEvent(new ErrorEvent('error',{message:'ResizeObserver loop limit exceeded'}))
        dispatchEvent(new ErrorEvent('error',{message:'Script error.'}))
        dispatchEvent(new ErrorEvent('error',{message:'Extension failed',filename:'chrome-extension://example/a.js'}))
      })
      assert.equal(await t.page.evaluate(()=>sessionStorage.getItem('guru.last-error')),value)
    })
  },
}
for(const width of [320,1280])for(const theme of ['light','dark'])checks[`audit-${width}-${theme}`]=async()=>{
  for(const data of [unread,newer])await withApp({width,theme,data},async t=>{
    await t.audit('recovery');await t.page.keyboard.press('Tab');await t.audit('recovery keyboard')
  })
  for(const storage of ['full','blocked-write'])await withApp({width,theme,storage},async t=>{await t.audit('save banner')})
  for(const [name,options]of [['People',{at:'#/people'}],['Today',{}],['Welcome',{beta:{unlocked:true,onboarded:false}}],['Gate',{data:null}],['WhySheet',{at:'#/today?sheet=why'}]])await withApp({width,theme,...options,broken:`**/${name}-*.js`},async t=>{
    await t.page.getByText(name==='WhySheet'?'Something broke here.':'Something broke on this screen.',{exact:true}).waitFor()
    broken(t);await t.audit('crash '+name)
    await t.page.getByText('Tell us what happened',{exact:true}).click();await t.audit('report '+name)
  })
  await withApp({width,theme,session:{__guru_break_app:'1'}},async t=>{broken(t);await t.audit('outer crash')})
}
