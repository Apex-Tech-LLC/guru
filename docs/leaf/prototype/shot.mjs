// Pictures of the drawings, with checks (sideways scrolling, small targets, tiny text, script errors).
//   node docs/leaf/prototype/shot.mjs out/ today week:dark me:light:1280:900        screen[:theme[:width[:height[:variant[:full]]]]]
//   node docs/leaf/prototype/shot.mjs out/ all:dark:390:844                         every screen once, whole page, about 20 seconds
// SCALE=1 for small files, Q='&kb=310' adds to the address, QUIET=1 prints only what is wrong, AT_ONCE=3 on a busy computer
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { launch, page } from './browser.mjs'

const SHEETS = 'why reach findday adddate prep prep2 debrief addmeeting addperson importcal chart tuvi tuvi0 bazi places calout install share delall restore addgoal review lunarborn papers askmore ai mine reminder ownnote'.split(' ')
const PAGES = 'today evening other blank week month year life people nobody person friend client nobirthday asknew ask asklost askday askpeople askwrite askmemory asksafe me gate w1 w2 find found payoff w4 w5 w6 unread newer broke gatehome gateapp installnote undo update nosave lunarday writing picture kit'.split(' ')
const VARIANTS = ['gatehome:code', 'gateapp:open', 'gateapp:android', 'w1:blank', 'w6:browser', 'w6:push', 'w6:done', 'week:open', 'me:safari', 'me:push', 'askwrite:changed', 'ai:on', 'mine:empty']

const [out, ...asked] = process.argv.slice(2)
mkdirSync(out.endsWith('/') ? out : dirname(out), { recursive: true })
const jobs = asked.flatMap(job => {
  const [s, t = 'light', w = '390', h = '844'] = job.split(':')
  if (s !== 'all') return job
  return [...PAGES.map(x => `${x}:${t}:${w}:${h}::full`), ...VARIANTS.map(x => x.split(':')).map(([x, v]) => `${x}:${t}:${w}:${h}:${v}:full`), ...SHEETS.map(x => `${x}:${t}:${w}:${+w < 700 ? 1900 : h}`)]
})
const queue = [...jobs], browser = await launch(), scale = process.env.SCALE ? +process.env.SCALE : null

async function one(job) {
  const [s, t = 'light', w = '390', h = '844', v = '', full = ''] = job.split(':'), phone = +w < 700
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: scale ?? (phone ? 2 : 1), reducedMotion: 'reduce', isMobile: phone, hasTouch: phone })
  const p = await ctx.newPage(), errs = []
  p.on('pageerror', e => errs.push(e.message)); p.on('requestfailed', r => errs.push('missing ' + r.url().split('/').pop()))
  await p.goto(`${page}?s=${s}&t=${t}${v ? '&v=' + v : ''}${full ? '&whole' : ''}${process.env.Q ?? ''}`)
  await p.waitForSelector('html[data-ready]', { timeout: 15000 }).catch(() => errs.push('not ready'))
  await p.waitForTimeout(60)
  if (full) { const all = await p.evaluate(() => document.documentElement.scrollHeight); await p.setViewportSize({ width: +w, height: Math.min(all, 7000) }); await p.waitForTimeout(80) }
  const found = await p.evaluate(() => {
    const W = document.documentElement.clientWidth, r = []
    if (document.documentElement.scrollWidth > W + 1) r.push(`page is ${document.documentElement.scrollWidth} wide`)
    for (const e of document.querySelectorAll('button,a,input,select,textarea,summary,[role=slider]')) {
      const c = e.getBoundingClientRect(); if (!c.width) continue
      const pad = getComputedStyle(e, '::before'), extra = pad.content !== 'none' && pad.position === 'absolute' ? 12 : 0
      // Seven columns cannot all be 44 wide on a 320 screen: there 36 is enough, as long as they are 44 high
      const wide = W < 360 && e.closest('.g-month,.g-record,.g-week7') ? 36 : 43.5
      if (c.height + extra < 43.5 || c.width < wide) r.push(`small target ${Math.round(c.width)}x${Math.round(c.height)} ${(e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 24)}`)
      if ((c.right > W + 1 || c.left < -1) && !e.closest('[data-scroll]')) r.push(`out of view ${e.textContent.trim().slice(0, 24)}`)
    }
    for (const e of document.querySelectorAll('.g-app *')) { const f = parseFloat(getComputedStyle(e).fontSize); if (f < 12 && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) r.push(`text ${f}px ${e.textContent.trim().slice(0, 20)}`) }
    return [...new Set(r)]
  })
  await p.screenshot({ path: `${out}${s}-${t}-${w}${v ? '-' + v : ''}.png`, fullPage: !!full })
  const said = [...errs, ...found].join(' | ')
  if (said || !process.env.QUIET) console.log(job, said || 'ok')
  await ctx.close()
}
await Promise.all(Array.from({ length: +(process.env.AT_ONCE ?? 6) }, async () => { for (let job; (job = queue.shift());) await one(job) }))
console.log(jobs.length, 'pictures in', out)
await browser.close()
