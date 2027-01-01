import { useState } from 'react'
import { Chip, DateField } from '../../parts'
import { addDays, isoDate } from '../../engine/dates'

export default function Due({ value, onChange, now }: { value: string; onChange(value: string): void; now: Date }) {
  const monday = addDays(now, (8 - now.getDay()) % 7 || 7)
  const options = [ ['Tomorrow', isoDate(addDays(now, 1))], ['Monday', isoDate(monday)], ['In a week', isoDate(addDays(now, 7))] ]
  const [pick, setPick] = useState(!options.some(([, day]) => day === value))
  return <><div className="g-chips" role="group" aria-label="When to see it">
    {options.map(([label, day]) => <Chip key={label} on={!pick && value === day} onClick={() => { setPick(false); onChange(day) }}>{label}</Chip>)}
    <Chip icon="plan" on={pick} onClick={() => setPick(true)}>Pick a date</Chip>
  </div>{pick && <DateField label="When to see it" value={value || null} onChange={day => onChange(day ?? '')} />}</>
}
