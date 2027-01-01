import { useId, useState } from 'react'
import type { Place } from '../types'
import { searchPlaces } from '../engine/places'

/** City picker that works offline from GURU's built-in list. */
export function PlaceField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string
  value?: Place
  onChange: (p: Place | undefined) => void
  hint?: string
}) {
  const id = useId()
  const [q, setQ] = useState(value?.name ?? '')
  const [open, setOpen] = useState(false)
  const results = open ? searchPlaces(q).map(hit => hit.place) : []
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        value={q}
        placeholder="Start typing a city"
        autoComplete="off"
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
          if (!e.target.value.trim()) onChange(undefined)
        }}
        onFocus={() => setOpen(true)}
      />
      {results.length > 0 && (
        <div className="card flat" style={{ padding: '4px 12px' }} role="listbox" aria-label={`${label} suggestions`}>
          {results.map((p) => (
            <button
              key={p.name}
              type="button"
              role="option"
              aria-selected={value?.name === p.name}
              className="linkrow"
              onClick={() => {
                onChange(p)
                setQ(p.name)
                setOpen(false)
              }}
            >
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      )}
      {open && q.trim().length > 1 && results.length === 0 && (
        <div className="hint">Not in GURU’s offline list yet. Pick the nearest big city in the same time zone.</div>
      )}
      {hint && <div className="hint">{hint}</div>}
    </div>
  )
}
