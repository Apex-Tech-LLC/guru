import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties } from 'react'
import { Leaf, Note, LinkButton } from '../../parts'
import { addDays, isoDate, parseIsoDate } from '../../engine/dates'
import { dayKey } from '../../engine/sky'
import { dayReading } from '../../reading/day'
import { askCheckIn } from '../../reading/recap'
import type { PulseRating } from '../../types'
import { useInk } from '../../lib/theme'
import { readNow, useNow } from '../../lib/now'
import { openSheet, readSheet, useSheet } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { goTo, readMovement, subscribeRouteChange, useMovement, type ScreenProps } from '../../router'
import { commit, getData, useApp } from '../../state/store'
import { saveCheckIn } from '../../state/actions'
import HomeNote from '../../shell/HomeNote'
import DayLeaf, { oldLeaf } from './DayLeaf'
import Sections, { sectionsFor } from './Sections'
import { orderOf } from './order'
import '../../styles/screens/today.css'

let lastTear: string | null = null, fromWelcome = false
subscribeRouteChange((before, after) => { if (before.name === 'welcome' && after.name === 'today') fromWelcome = true })
function morning(date: string) {
  let saved = lastTear
  try { saved = localStorage.getItem('guru.leaf') ?? saved } catch { /* The open page still remembers. */ }
  return fromWelcome || saved !== date
}
function rememberMorning(date: string) {
  lastTear = date; fromWelcome = false
  try { localStorage.setItem('guru.leaf', date) } catch { /* A blocked store does not repeat the tear. */ }
}
const moves = () => !matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Today({ route }: ScreenProps<'today'>) {
  const data = useApp(), now = useNow(), sheet = useSheet(), movement = useMovement()
  const [held, setHeld] = useState(false), [shownNow, setShownNow] = useState(now)
  const leaf = useRef<HTMLDivElement>(null), [leafHeight, setLeafHeight] = useState(0)
  const date = route.date ?? isoDate(shownNow), minute = Math.floor(+shownNow / 60000)
  const reading = useMemo(() => dayReading(data, parseIsoDate(date), shownNow), [data, date, minute])
  const model = useMemo(() => sectionsFor(data, reading, shownNow), [data, reading, minute])
  const footDate = reading.foot ? isoDate(reading.foot.window.start) : date
  const footReading = useMemo(() => footDate === date ? reading : dayReading(data, parseIsoDate(footDate), shownNow), [data, footDate, date, reading, minute])
  const [initialSlow] = useState(() => !route.date && morning(date) && movement.kind !== 'restore')
  const [draws, setDraws] = useState(!initialSlow)
  const [tear, setTear] = useState<ComponentProps<typeof Leaf>['tear']>(() => initialSlow && moves() ? {
    page: oldLeaf(dayReading(data, addDays(parseIsoDate(date), -1), shownNow), data.settings), dir: 'on', pace: 'day',
    onDone: () => { setTear(undefined); setDraws(true) },
  } : undefined)
  const previous = useRef(date), stepEntry = useRef<string | null>(null), stepping = useRef(false)
  const [answered, setAnswered] = useState<{ check: NonNullable<ReturnType<typeof askCheckIn>>; rating: PulseRating } | null>(null)
  const candidate = model.check ?? (answered?.check.date === (shownNow.getHours() < 12 ? isoDate(addDays(shownNow, -1)) : isoDate(shownNow)) ? answered.check : null)
  const list = orderOf({ now: shownNow, reading, next: model.next, meetings: model.meetings, check: candidate,
    debrief: !!model.debrief, reach: !!model.reach, goals: !!model.goals.length, dates: !!model.dates.length, lunar: !!model.lunar, already: model.already })
  const right = list.filter(section => section !== 'advice')
  const column = right.find(section => ['reach', 'goals', 'dates', 'lunar'].includes(section))
  const startsColumn = column && right.indexOf(column) > 0 ? column : null
  useInk(dayKey(parseIsoDate(date)), { top: 'ink' })

  useEffect(() => {
    if (!held && (!sheet || isoDate(now) === isoDate(shownNow))) setShownNow(now)
  }, [now, held, sheet, shownNow])
  useEffect(() => {
    const release = () => setHeld(false)
    window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release); window.addEventListener('blur', release)
    return () => { window.removeEventListener('pointerup', release); window.removeEventListener('pointercancel', release); window.removeEventListener('blur', release) }
  }, [])
  const slow = useCallback((before: string) => {
    rememberMorning(date)
    if (!moves()) { setDraws(false); return }
    setDraws(false)
    const old = dayReading(getData(), parseIsoDate(before), shownNow)
    setTear({ page: oldLeaf(old, getData().settings), dir: 'on', pace: 'day', onDone: () => { setTear(undefined); setDraws(true) } })
  }, [date, minute])
  useLayoutEffect(() => {
    if (previous.current !== date) {
      const before = previous.current; previous.current = date; setAnswered(null)
      if (!route.date && morning(date) && movement.kind !== 'restore') slow(before)
      else if (!stepping.current) { setTear(undefined); setDraws(false) }
    }
    stepping.current = false
    if (stepEntry.current && stepEntry.current !== movement.to) stepEntry.current = null
  }, [date, movement])
  useEffect(() => {
    if (!route.date) rememberMorning(date)
  }, [])
  useLayoutEffect(() => {
    const node = leaf.current
    if (!node) return
    const measure = () => setLeafHeight(node.getBoundingClientRect().height)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(node); return () => watch.disconnect()
  }, [])

  const step = useCallback((n: number) => {
    if (readSheet()) return
    const target = isoDate(addDays(parseIsoDate(date), n)), today = isoDate(readNow())
    stepping.current = true; setDraws(false)
    if (moves()) setTear({ page: oldLeaf(reading, data.settings), dir: n < 0 ? 'back' : 'on', pace: 'step', onDone: () => setTear(undefined) })
    else setTear(undefined)
    if (target === today && stepEntry.current) {
      stepEntry.current = null; history.back(); return
    }
    if (!stepEntry.current) {
      // An externally opened date also gets a visible Today entry to return to.
      if (date !== today) goTo({ name: 'today', date: null }, { replace: true })
      goTo({ name: 'today', date: target }); stepEntry.current = readMovement().to
    } else goTo({ name: 'today', date: target }, { replace: true })
  }, [date, reading, data.settings])
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || readSheet()) return
      if ((e.target as Element).closest('input,textarea,select,[contenteditable="true"],[role="slider"],[role="tablist"],.g-tide')) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1) }
    }
    document.addEventListener('keydown', keys); return () => document.removeEventListener('keydown', keys)
  }, [step])
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null)
  return <div className="g-day g-today" style={{ '--g-leaf-height': `${leafHeight}px` } as CSSProperties} onPointerDownCapture={() => setHeld(true)}>
    <div className="g-left" ref={leaf}
      onPointerDown={e => {
        if (e.pointerType === 'mouse' || e.clientX < 24 || e.clientX > innerWidth - 24 || (e.target as Element).closest('.g-tide,button,a')) return
        swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerCancel={() => { swipe.current = null }}
      onPointerUp={e => {
        const start = swipe.current; swipe.current = null
        if (!start || e.pointerId !== start.id) return
        const x = e.clientX - start.x, y = e.clientY - start.y
        if (Math.abs(x) > 48 && Math.abs(x) >= Math.abs(y) * 1.5) step(x < 0 ? 1 : -1)
      }}>
      <DayLeaf reading={reading} now={shownNow} settings={data.settings} draws={draws} tear={tear} footReading={footReading}
        onPrev={() => step(-1)} onNext={() => step(1)} onShare={() => openSheet('share', date)} onRead={() => {
          if (!getData().settings.seen.curve) commit(d => { d.settings.seen.curve = readNow().toISOString() }, { undo: false })
        }} />
    </div>
    <div className="g-view">
      <HomeNote />
      {data.profile.sampleBirth && <div className="g-sec"><Note action={<LinkButton href="#/welcome/1">Use my birthday</LinkButton>}>This is the day of a made-up person.</Note></div>}
      {list.map(section => { const Wrap = section === startsColumn ? 'div' : Fragment; return <Wrap key={section} {...(section === startsColumn ? { className: 'g-today-column' } : {})}><Sections section={section} data={data} reading={reading} now={shownNow} model={model} check={candidate} rating={answered?.check.date === candidate?.date ? answered?.rating ?? '' : ''} onRate={rating => {
        if (!candidate) return
        const fresh = readNow()
        if (candidate.date > isoDate(fresh)) return
        const result = saveCheckIn({ date: candidate.date, rating, said: candidate.said })
        if (result.ok) { setAnswered({ check: candidate, rating }); navigator.vibrate?.(8) } else tell(result, '')
      }} /></Wrap> })}
    </div>
  </div>
}
