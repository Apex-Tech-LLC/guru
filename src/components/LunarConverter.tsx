import { useState } from 'react'
import { pad } from '../engine/dates'
import { canChiYear, describeLunar, lunarMonthLength, lunarToSolar, solarToLunar, vietnamClockNote } from '../engine/lunar'
import { Seg } from './ui'

/** Lunar ↔ Western converter, with the Vietnam clock note for old records. */
export function LunarConverter({ onUse, compact }: { onUse?: (iso: string, utcOffset?: number) => void; compact?: boolean }) {
  const [dir, setDir] = useState<'to-western' | 'to-lunar'>('to-western')
  const [ld, setLd] = useState(1)
  const [lm, setLm] = useState(1)
  const [ly, setLy] = useState(1970)
  const [leap, setLeap] = useState(false)
  const [western, setWestern] = useState('')
  const [region, setRegion] = useState<'south' | 'north'>('south')

  let resultIso: string | null = null
  let out: string
  if (dir === 'to-western') {
    const max = lunarMonthLength(lm, ly, leap)
    const r = ly >= 1900 && ly <= 2100 && ld >= 1 && ld <= Math.max(max, 1) ? lunarToSolar(ld, lm, ly, leap) : null
    if (r) {
      resultIso = `${r.year}-${pad(r.month)}-${pad(r.day)}`
      out = `Western date: ${new Date(r.year, r.month - 1, r.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`
    } else out = leap ? `Lunar year ${ly} has no leap month ${lm}. Untick “leap month”.` : 'Check the lunar day, month and year.'
  } else {
    const m = western.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (m) {
      const l = solarToLunar(Number(m[3]), Number(m[2]), Number(m[1]))
      resultIso = western
      out = `Lunar date: ${describeLunar(l)}`
    } else out = 'Pick a Western date.'
  }
  const note = resultIso && Number(resultIso.slice(0, 4)) >= 1945 && Number(resultIso.slice(0, 4)) <= 1976 ? vietnamClockNote(resultIso, region) : null

  return (
    <div className="stack">
      <Seg
        label="Convert"
        small={compact}
        value={dir}
        onChange={setDir}
        options={[
          { value: 'to-western', label: 'Lunar → Western' },
          { value: 'to-lunar', label: 'Western → Lunar' },
        ]}
      />
      {dir === 'to-western' ? (
        <>
          <div className="rowflex" style={{ alignItems: 'flex-start' }}>
            <div className="field grow">
              <label htmlFor="ln-d">Day</label>
              <input id="ln-d" className="input" type="number" inputMode="numeric" min={1} max={30} value={ld} onChange={(e) => setLd(Number(e.target.value))} />
            </div>
            <div className="field grow">
              <label htmlFor="ln-m">Month</label>
              <input id="ln-m" className="input" type="number" inputMode="numeric" min={1} max={12} value={lm} onChange={(e) => setLm(Number(e.target.value))} />
            </div>
            <div className="field grow">
              <label htmlFor="ln-y">Year</label>
              <input id="ln-y" className="input" type="number" inputMode="numeric" min={1900} max={2100} value={ly} onChange={(e) => setLy(Number(e.target.value))} />
            </div>
          </div>
          <label className="rowflex" style={{ minHeight: 44, gap: 10 }}>
            <input type="checkbox" checked={leap} onChange={(e) => setLeap(e.target.checked)} style={{ width: 22, height: 22 }} />
            <span>Leap month (tháng nhuận)</span>
          </label>
          <div className="meta">Year {ly}: {canChiYear(ly)}</div>
        </>
      ) : (
        <div className="field">
          <label htmlFor="ln-w">Western date</label>
          <input id="ln-w" className="input" type="date" value={western} onChange={(e) => setWestern(e.target.value)} />
        </div>
      )}
      <div className="field">
        <label htmlFor="ln-r">Where in Vietnam was the record made?</label>
        <select id="ln-r" className="select input" value={region} onChange={(e) => setRegion(e.target.value as 'south' | 'north')}>
          <option value="south">The South</option>
          <option value="north">The North</option>
        </select>
      </div>
      <div className="alert" role="status">
        <p>{out}</p>
        {note && <p className="mt8">{note.text} Clock used: UTC+{note.offset}.</p>}
      </div>
      {onUse && resultIso && (
        <button type="button" className="btn btn-outline btn-block" onClick={() => onUse(resultIso!, note?.offset === 8 ? 8 : undefined)}>
          Use this as my birth date
        </button>
      )}
    </div>
  )
}
