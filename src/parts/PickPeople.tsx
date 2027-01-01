import { useLayoutEffect, useRef, useState } from 'react'
import type { Face } from '../reading/shared'
import { Group } from './fields'
import { Chip } from './choices'
import { LinkButton } from './buttons'
import { PersonMark } from './marks'
import { Search } from './search'

export function PickPeople({
  label,
  people,
  value,
  onChange,
  multi = false,
  onAdd,
}: {
  label: string
  people: Face[]
  value: string[]
  onChange(ids: string[]): void
  multi?: boolean
  onAdd?(name: string): void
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
    onChange(multi ? (value.includes(id) ? value.filter((v) => v !== id) : [...value, id]) : [id])
    setOpen(false)
    setQuery('')
  }
  const options = people.filter((p) =>
    p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  )
  const visible = [
    ...people.slice(0, 3),
    ...people.filter((p) => value.includes(p.id) && !people.slice(0, 3).includes(p)),
  ]
  return (
    <div ref={box}>
      <Group label={label}>
        <div className="g-chips">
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
              <>
                <p className="g-hint">Nobody called “{query}” yet.</p>
                {onAdd && (
                  <LinkButton icon="plus" onClick={() => onAdd(query)}>
                    Add {query}
                  </LinkButton>
                )}
              </>
            }
          />
        )}
      </Group>
    </div>
  )
}
