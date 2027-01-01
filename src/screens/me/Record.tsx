import { useEffect, useMemo, useRef } from 'react'
import { Cell, Legend, PersonMark, Ring, Section, Swatch } from '../../parts'
import type { AppData, PulseRating } from '../../types'
import { dayKey } from '../../engine/sky'
import { initials } from '../../engine/people'
import { recap, record, type RecapLine } from '../../reading/recap'
import { openSheet, useSheet } from '../../lib/sheet'

const RING: Record<PulseRating, 1 | 2 | 3> = { spot_on: 3, mixed: 2, off: 1 }
const LEGEND = [{ lead: <Ring value={3} />, label: 'Spot on' }, { lead: <Ring value={2} />, label: 'Partly' }, { lead: <Ring value={1} />, label: 'Not really' }, { lead: <Ring value={0} />, label: 'Not rated' }]

/** The last fourteen days as rings. A tap judges that day again, and the cursor comes back to it. */
export function Record({ data, now }: { data: AppData; now: Date }) {
  const minute = Math.floor(+now / 60000), r = useMemo(() => record(data, now), [data, minute])
  const sheet = useSheet(), tapped = useRef<string | null>(null), grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (sheet || !tapped.current) return
    const date = tapped.current
    tapped.current = null
    // The shell gives the cursor back to where it was; a browser that focuses no button gives it to the page. This comes after.
    const later = setTimeout(() => grid.current?.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus({ preventScroll: true }))
    return () => clearTimeout(later)
  }, [sheet])
  return <Section title="Is GURU right about you?">
    <p className="g-voice">{r.line}</p>
    <div className="g-record" ref={grid}>
      {r.days.slice(0, 7).map(d => <span key={d.date} aria-hidden="true">{d.weekday}</span>)}
      {r.days.map(d => <button type="button" className="g-rate" key={d.date} data-date={d.date} aria-label={d.label} onClick={() => { tapped.current = d.date; openSheet('rate', d.date) }}>
        <Ring value={d.rating ? RING[d.rating] : 0} /><b>{d.numeral}</b></button>)}
    </div>
    <Legend items={LEGEND} />
    {r.learned && <p className="g-sub g-learned">{r.learned}</p>}
  </Section>
}

const faceOf = (data: AppData, id: string) => {
  const person = data.people.find(p => p.id === id)
  return person ? { key: person.birth?.date ? dayKey(person.birth.date) : 'blank' as const, initials: initials(person.name) } : null
}
function Lead({ line, data }: { line: RecapLine; data: AppData }) {
  const face = line.personId ? faceOf(data, line.personId) : null
  return line.kind ? <Swatch kind={line.kind} /> : face ? <PersonMark face={face} size="s" /> : <Cell level={4} size="key" />
}

/** What GURU got right, each line with what it is about in front of it. */
export function Worked({ data, now, birthday }: { data: AppData; now: Date; birthday: boolean }) {
  const minute = Math.floor(+now / 60000), { lines, need } = useMemo(() => recap(data, now), [data, minute])
  if (!lines.length && !(need && birthday)) return null
  return <Section title="What has worked">
    {lines.length > 0 && <div className="g-rows">{lines.map(line => <div className="g-worked" key={line.id}><Lead line={line} data={data} /><p className="g-voice is-s">{line.text}</p></div>)}</div>}
    {need && (lines.length ? <p className="g-sub g-learned">{need}</p> : <p className="g-voice is-s">{need}</p>)}
  </Section>
}
