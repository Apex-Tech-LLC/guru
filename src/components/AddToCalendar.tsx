// "Add to Calendar". Without a live server it saves a .ics file, as always.
// Signed in to a live server it writes the event to the tester's server
// calendar and offers the .ics link; if the server says no, the file is
// still one tap away.
import { useState } from 'react'
import { Icon } from './Icons'
import { toast } from './ui'
import type { Settings } from '../types'
import { resolveServerUrl, signedInRemote, type CalendarSource } from '../services/apiAdapter'

export function AddToCalendar({
  settings,
  source,
  refId,
  local,
  className = 'btn btn-outline btn-sm',
  label = 'Add to Calendar',
}: {
  settings: Pick<Settings, 'serverUrl' | 'serverToken'>
  source: CalendarSource
  /** What the server needs to find the item: a goal id, the window start, or a meeting id. */
  refId: string
  /** The offline path: saves the .ics file and says so. */
  local: () => void
  className?: string
  label?: string
}) {
  const remote = signedInRemote(settings)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ added: boolean; calendar: string; url: string } | null>(null)
  const [error, setError] = useState('')

  async function add() {
    if (!remote) return local()
    setBusy(true)
    setError('')
    const r = await remote.addToCalendar(source, refId)
    setBusy(false)
    if (r.ok) {
      setDone({ added: r.data.added, calendar: r.data.calendar, url: r.data.ics_event_url ? resolveServerUrl(settings.serverUrl!, r.data.ics_event_url) : '' })
      toast(r.data.added ? 'Added to your calendar.' : 'Already on your calendar.')
    } else setError(r.error.message)
  }

  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => void add()}>
        <Icon.calendar />
        {busy ? 'Adding…' : label}
      </button>
      {done && (
        <p className="meta mt8" role="status">
          {done.added ? 'Added' : 'Already added'} to {done.calendar || 'your calendar'}.
          {done.url && (
            <>
              {' '}
              <a href={done.url} download style={{ textDecoration: 'underline' }}>
                Download the .ics file
              </a>
            </>
          )}
        </p>
      )}
      {error && (
        <p className="meta mt8" role="alert">
          {error}
        </p>
      )}
      {error && (
        <button type="button" className="btn btn-ghost btn-sm mt8" onClick={local}>
          Save a calendar file instead
        </button>
      )}
    </>
  )
}
