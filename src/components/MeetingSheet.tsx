import { useState } from 'react'
import type { Meeting, Person } from '../types'
import { hhmm, isoDate, uid } from '../engine/dates'
import { ROLE_LABEL } from '../engine/framing'
import { deleteMeeting, saveMeeting } from '../state/actions'
import { Sheet } from './ui'

/** Add or edit a quick meeting. Nothing leaves this device. */
export function MeetingSheet({ meeting, people, onClose }: { meeting?: Meeting; people: Person[]; onClose: () => void }) {
  const start = meeting ? new Date(meeting.start) : new Date(Date.now() + 60 * 60000)
  if (!meeting) start.setMinutes(0, 0, 0)
  const [title, setTitle] = useState(meeting?.title ?? '')
  const [date, setDate] = useState(isoDate(start))
  const [time, setTime] = useState(hhmm(start))
  const [minutes, setMinutes] = useState(meeting?.minutes ?? 30)
  const [who, setWho] = useState<string[]>(meeting?.attendeeIds ?? [])
  const [err, setErr] = useState('')

  function save() {
    if (!title.trim()) return setErr('Give the meeting a name.')
    const [y, m, d] = date.split('-').map(Number)
    const [hh, mm] = time.split(':').map(Number)
    const s = new Date(y, m - 1, d, hh, mm)
    if (Number.isNaN(s.getTime())) return setErr('Check the date and time.')
    saveMeeting({ id: meeting?.id ?? uid('meet'), title: title.trim(), start: s.toISOString(), minutes, attendeeIds: who, sample: meeting?.sample })
    onClose()
  }

  return (
    <Sheet title={meeting ? 'Edit meeting' : 'Add a meeting'} onClose={onClose}>
      <div className="field">
        <label htmlFor="m-title">What is it?</label>
        <input id="m-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="1:1 with Dana" />
      </div>
      <div className="rowflex" style={{ alignItems: 'flex-start' }}>
        <div className="field grow">
          <label htmlFor="m-date">Date</label>
          <input id="m-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field grow">
          <label htmlFor="m-time">Start</label>
          <input id="m-time" className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="m-len">How long</label>
        <select id="m-len" className="select input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
          {[15, 30, 45, 60, 90, 120].map((n) => (
            <option key={n} value={n}>
              {n} minutes
            </option>
          ))}
        </select>
      </div>
      {people.length > 0 && (
        <div className="field">
          <span className="label">Who is in it</span>
          <div className="chips">
            {people.map((p) => {
              const on = who.includes(p.id)
              return (
                <button
                  key={p.id}
                  type="button"
                  className="chip-btn"
                  aria-pressed={on}
                  style={on ? { background: 'var(--fg)', color: 'var(--page)' } : undefined}
                  onClick={() => setWho((w) => (on ? w.filter((x) => x !== p.id) : [...w, p.id]))}
                >
                  {p.name.split(' ')[0]} · {ROLE_LABEL[p.role]}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {err && (
        <div className="alert warn" role="alert">
          <p>{err}</p>
        </div>
      )}
      <button type="button" className="btn btn-block" onClick={save}>
        Save meeting
      </button>
      {meeting && (
        <button
          type="button"
          className="btn btn-outline btn-block"
          onClick={() => {
            deleteMeeting(meeting.id)
            onClose()
          }}
        >
          Delete meeting
        </button>
      )}
    </Sheet>
  )
}
