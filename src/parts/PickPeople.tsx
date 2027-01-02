import { useLayoutEffect, useRef, useState } from 'react'
import type { Face } from '../reading/shared'
import { Group } from './fields'
import { Chip } from './choices'
import { LinkButton } from './buttons'
import { PersonMark } from './marks'
import { Search } from './search'
import { fold } from '../engine/places'

export const peopleMatches = (people: Face[], query: string, chosen: string[]) =>
  people.filter((p) => !chosen.includes(p.id) && fold(p.name).includes(fold(query)))
export const pickPerson = (chosen: string[], id: string, multi = false) =>
  chosen.includes(id) ? chosen.filter((value) => value !== id) : multi ? [...chosen, id] : [id]

export function PickPeople({
  label,
  people,
  value,
  onChange,
  multi = false,
  onAdd,
  none,
}: {
  label: string
  people: Face[]
  value: string[]
  onChange(ids: string[]): void
  multi?: boolean
  onAdd?(name: string): void
  /** The words of a first chip that stands for nobody ("Just me"): on while `value` is empty, and it leaves room for two people only. */
  none?: string
}) {
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState(''),
    box = useRef<HTMLDivElement>(null),
    focus = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (open) box.current?.querySelector('input')?.focus()
    else if (focus.current) {
      const chosen = Array.from(
        box.current?.querySelectorAll<HTMLElement>('[data-person]') ?? [],
      ).find((button) => button.dataset.person === focus.current)
      const target = chosen ?? box.current?.querySelector<HTMLElement>('button:last-child')
      target?.focus()
      focus.current = null
    }
  }, [open, value])
  const pick = (id: string) => {
    focus.current = id
    onChange(pickPerson(value, id, multi))
    setOpen(false)
    setQuery('')
  }
  const options = peopleMatches(people, query, value)
  const missing = peopleMatches(people, query, []).length === 0
  const shown = people.slice(0, none ? 2 : 3)
  const visible = [...shown, ...people.filter((p) => value.includes(p.id) && !shown.includes(p))]
  return (
    <div ref={box}>
      <Group label={label}>
        <div className="g-chips">
          {none && (
            <Chip
              on={value.length === 0}
              onClick={() => {
                focus.current = null
                onChange([])
                setOpen(false)
                setQuery('')
              }}
            >
              {none}
            </Chip>
          )}
          {visible.map((p) => (
            <Chip
              key={p.id}
              data-person={p.id}
              on={value.includes(p.id)}
              onClick={() => pick(p.id)}
            >
              {p.first}
            </Chip>
          ))}
          <Chip on={open} icon="search" onClick={() => setOpen((x) => !x)}>
            Someone else
          </Chip>
        </div>
        {open && (
          <Search
            label="Name"
            listLabel="People"
            value={query}
            onChange={setQuery}
            onChoose={(p) => pick(p.id)}
            results={options.map((p) => ({
              id: p.id,
              value: p,
              title: p.name,
              lead: <PersonMark face={p} size="s" />,
            }))}
            empty={
              missing ? (
                <>
                  <p className="g-hint">Nobody called “{query}” yet.</p>
                  {onAdd && (
                    <LinkButton icon="plus" onClick={() => onAdd(query)}>
                      Add {query}
                    </LinkButton>
                  )}
                </>
              ) : undefined
            }
          />
        )}
      </Group>
    </div>
  )
}
