import { useId, useState, type ReactNode } from 'react'
import { SearchInput } from './fields'
export interface SearchResult<T> {
  id: string
  value: T
  title: string
  sub?: string
  lead?: ReactNode
}
export function Search<T>({
  label,
  value,
  onChange,
  results,
  onChoose,
  onFocus,
  placeholder,
  empty,
}: {
  label: string
  value: string
  onChange(value: string): void
  results: SearchResult<T>[]
  onChoose(value: T): void
  onFocus?(): void
  placeholder?: string
  empty?: ReactNode
}) {
  const id = useId(),
    [active, setActive] = useState(0),
    [closed, setClosed] = useState(false),
    open = !closed && !!value && results.length > 0
  const index = Math.min(active, Math.max(0, results.length - 1))
  return (
    <>
      <SearchInput
        value={value}
        placeholder={placeholder}
        aria-label={label}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${index}` : undefined}
        autoComplete="off"
        onFocus={onFocus}
        onChange={(e) => {
          setClosed(false)
          setActive(0)
          onChange(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape' && open) {
            e.preventDefault()
            setClosed(true)
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setClosed(false)
            setActive(
              (index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) %
                Math.max(1, results.length),
            )
          } else if (e.key === 'Enter' && open) {
            e.preventDefault()
            onChoose(results[index].value)
            setClosed(true)
          }
        }}
      />
      {open ? (
        <ul
          className="g-hits"
          id={`${id}-list`}
          role="listbox"
          aria-label={label === 'City' ? 'Cities' : 'People'}
        >
          {results.map((r, i) => (
            <li
              role="option"
              key={r.id}
              id={`${id}-${i}`}
              aria-selected={i === index}
              onPointerDown={(e) => e.preventDefault()}
              onPointerMove={() => setActive(i)}
              onClick={() => {
                onChoose(r.value)
                setClosed(true)
              }}
            >
              {r.lead}
              <span className="g-row-t">
                <b>{r.title}</b>
                {r.sub && <span>{r.sub}</span>}
              </span>
            </li>
          ))}
        </ul>
      ) : !closed && value && !results.length ? (
        empty
      ) : null}
    </>
  )
}
