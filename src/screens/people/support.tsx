// Small pieces the people screens and sheets share.
import '../../styles/screens/people.css'
import { useMemo, type KeyboardEvent, type ReactNode } from 'react'
import { Button, Icon, PickPeople, Sheet } from '../../parts'
import type { Person } from '../../types'
import { initials } from '../../engine/people'
import { dayKey, type DayKey } from '../../engine/sky'
import { peopleRows } from '../../reading/people'
import { useNow } from '../../lib/now'
import { openSheet } from '../../lib/sheet'
import { useApp } from '../../state/store'

/** A sheet that cannot show what it was asked for still shows a dialog, with one sentence and a way out. */
export function Gone({ title, text, close }: { title: string; text: string; close(): void }) {
  return <Sheet title={title} onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>{text}</p></Sheet>
}

export function Problem({ id, children }: { id?: string; children: ReactNode }) {
  return <p className="g-error" id={id}><Icon name="info" small />{children}</p>
}

/** Enter in a one-line field saves the form. Never in a text area, a button or a list that takes Enter itself. */
export function saveOnEnter(save: () => void) {
  return (e: KeyboardEvent<HTMLElement>) => {
    const field = e.target as HTMLElement
    if (e.key !== 'Enter' || e.defaultPrevented || e.nativeEvent.isComposing || field.tagName !== 'INPUT' || field.closest('.g-form') !== e.currentTarget) return
    e.preventDefault()
    save()
  }
}

/** Asks for a person when a sheet was opened without one. */
export function PersonChoice({ label, value, onChange }: { label: string; value: string | null; onChange(id: string | null): void }) {
  const data = useApp(), now = useNow()
  const faces = useMemo(() => peopleRows(data, now), [data, now])
  if (!faces.length) return <div className="g-empty"><p className="g-voice">Add a person first.</p><Button kind="quiet" size="s" icon="plus" onClick={() => openSheet('person')}>Add someone</Button></div>
  return <PickPeople label={label} people={faces} value={value ? [value] : []} onChange={ids => onChange(ids[0] ?? null)} onAdd={name => openSheet('person', null, { name })} />
}

/** What a person mark needs, the way the readings make it. */
export function markOf(p: Pick<Person, 'name' | 'birth'>): { key: DayKey | 'blank'; initials: string } {
  return { key: p.birth?.date ? dayKey(p.birth.date) : 'blank', initials: initials(p.name) }
}
export const inDialog = () => document.querySelector('[role="dialog"]')
