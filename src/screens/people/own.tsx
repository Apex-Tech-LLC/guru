// What the sheets for a note and a reminder share: whose it is, and where they lead back to.
import { useMemo, useRef } from 'react'
import { PickPeople } from '../../parts'
import { peopleRows } from '../../reading/people'
import { useNow } from '../../lib/now'
import { openSheet } from '../../lib/sheet'
import { useApp } from '../../state/store'

/** "Just me" (or "My notes") first, then two people, then a search. Whoever is not there any more means nobody. */
export function Whose({ label, none, value, onChange }: { label: string; none: string; value: string | null; onChange(id: string | null): void }) {
  const data = useApp(), now = useNow()
  const faces = useMemo(() => peopleRows(data, now), [data, now])
  const there = faces.some(f => f.id === value)
  return <PickPeople label={label} none={none} people={faces} value={there && value ? [value] : []} onChange={ids => onChange(ids[0] ?? null)} onAdd={name => openSheet('person', null, { name })} />
}

/** The person a sheet was opened for, when they still exist. */
export const personOf = (people: { id: string }[], id: string | undefined): string | null => people.find(p => p.id === id)?.id ?? null

/**
 * Closes the sheet, and opens "Notes and reminders" again when that is where it came from (`from`).
 * `closeSheet` goes one step back later than the next line runs, so `openSheet` comes after it: the address then keeps the page below.
 */
export function useLeave(from: string | undefined, close: () => void): () => void {
  const left = useRef(false)
  return () => {
    if (left.current) return
    left.current = true
    close()
    if (from === 'mine') openSheet('mine')
  }
}
