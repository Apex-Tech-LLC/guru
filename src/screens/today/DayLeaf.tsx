import { useMemo, useState, type ComponentProps } from 'react'
import { Button, IconButton, Leaf, Swatch, Tide, words, type LeafPage } from '../../parts'
import type { DayReading, WindowRow } from '../../reading/day'
import type { Settings } from '../../types'
import { isoDate, parseIsoDate } from '../../engine/dates'
import { formatOf } from '../../lib/format'
import { addTo } from '../../lib/addTo'
import { readNow } from '../../lib/now'
import { getData } from '../../state/store'
import { toast } from '../../parts'
import { curveDay, curveSVG } from '../../parts/curve'
import { goTo } from '../../router'

export function addWindow(window: WindowRow, reading: DayReading) {
  const now = readNow()
  if (window.end <= now) { toast('That hour is over. Choose another one.'); return }
  addTo({
    uid: window.kind === 'best' ? `window-${isoDate(window.start)}` : window.id,
    title: `${window.kind === 'best' ? 'Best' : 'Good'} time for ${window.title}`,
    start: window.start, end: window.end, note: reading.say,
    alarms: [getData().settings.remindBefore],
  })
}

export function leafPage(r: DayReading, children?: LeafPage['children']): LeafPage {
  return {
    date: r.date, day: r.key, number: r.numeral, weekday: r.weekday, month: r.month,
    lunar: r.lunar ? { text: r.lunar, moon: r.moon } : null,
    kind: r.kind && r.level !== null ? { text: r.dayName ? `${r.kind}, ${r.dayName}` : r.kind, level: r.level } : null,
    say: r.say, children,
  }
}

export default function DayLeaf({ reading: r, now, settings, draws, tear, onPrev, onNext, onShare, onRead, footReading }: {
  reading: DayReading; now: Date; settings: Settings; draws: boolean
  tear?: ComponentProps<typeof Leaf>['tear']
  onPrev(): void; onNext(): void; onShare(): void; onRead(): void
  footReading: DayReading
}) {
  const [read, setRead] = useState<Parameters<NonNullable<ComponentProps<typeof Tide>['onRead']>>[0]>(null)
  const f = formatOf(settings), today = r.date === isoDate(now)
  const body = <>
    {r.tide ? <>
      <Tide tide={r.tide} windows={r.windows} meetings={r.meetings} now={today ? now : null} clock={settings.clock} draws={draws}
        onRead={at => { setRead(at); if (at) onRead() }} />
      <div className="g-today-foot">
        <div className={`g-next ${read ? 'g-next-size' : ''}`} aria-hidden={read ? true : undefined} inert={!!read}>
          {r.foot && <><Swatch kind={r.foot.window.kind} /><div className="g-next-t"><b>{r.foot.title}</b>{r.foot.text}</div><IconButton icon="add" label={`Add to calendar, ${f.range(r.foot.window.start, r.foot.window.end)}`} onClick={() => addWindow(r.foot!.window, footReading)} /></>}
        </div>
        {r.windows.map(w => <div key={w.id} className="g-next g-next-size" aria-hidden="true" inert><span className="g-sw" /><div className="g-next-t"><b>{f.time(w.peak)}</b>{w.kind === 'careful' ? `Careful. ${w.title}` : `${words[w.kind]} for ${w.title}`}</div></div>)}
        {read && <div className="g-next g-next-reading"><Swatch kind={read.window?.kind ?? 'even'} /><div className="g-next-t"><b>{f.time(read.time)}</b>{read.window ? read.window.kind === 'careful' ? `Careful. ${read.window.title}` : `${words[read.window.kind]} for ${read.window.title}` : 'An ordinary hour'}</div></div>}
      </div>
      {!settings.seen.curve && settings.seen.opened && isoDate(new Date(settings.seen.opened)) === isoDate(now) && <p className="g-curve-hint">Touch the curve to read any hour.</p>}
    </> : <div className="g-ask-in"><Button kind="white" wide onClick={() => goTo({ name: 'welcome', step: 1, edit: false })}>Add your birthday</Button><p>Then the hours, the people and the plans here are about you.</p></div>}
  </>
  const page = useMemo(() => leafPage(r, body), [r, settings, read, draws, now, footReading])
  return <Leaf page={page} title={today ? 'Today' : r.weekday} onPrev={onPrev} onNext={onNext} onShare={onShare} tear={tear} />
}

export function oldLeaf(r: DayReading, settings: Settings): LeafPage {
  const f = formatOf(settings)
  return leafPage(r, r.tide ? <><div className="g-tide" dangerouslySetInnerHTML={{ __html: curveSVG(curveDay(r.tide, r.windows, r.meetings), { W: 390, H: 184, id: 'torn-curve', formatTime: m => { const t = parseIsoDate(r.date, 0, m); return f.time(t) } }) }} /><div className="g-next">{r.foot && <><Swatch kind={r.foot.window.kind} /><div className="g-next-t"><b>{r.foot.title}</b>{r.foot.text}</div></>}</div></> : <div className="g-ask-in"><Button kind="white" wide tabIndex={-1}>Add your birthday</Button><p>Then the hours, the people and the plans here are about you.</p></div>)
}

export const dateFromId = (id: string | null, fallback: string) => {
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(id)) return parseIsoDate(fallback)
  const date = parseIsoDate(id)
  return isoDate(date) === id ? date : parseIsoDate(fallback)
}
