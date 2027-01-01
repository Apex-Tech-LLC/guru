import { useRef, type ButtonHTMLAttributes } from 'react'
import type { HourKind } from '../reading/shared'
import { Icon, type IconName } from './icons'
import { Swatch } from './marks'
import { Ring } from './small'

export interface Option {
  value: string
  label: string
  icon?: IconName
}
export function Chip({
  on = false,
  icon,
  children,
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean; icon?: IconName }) {
  return (
    <button {...rest} type={type} className={`g-chip ${className}`} aria-pressed={on}>
      {icon && <Icon name={icon} small />}
      {children}
    </button>
  )
}
export function Chips({
  label,
  value,
  onChange,
  options,
  multi = false,
}: {
  label: string
  value: string | string[]
  onChange(value: string[]): void
  options: Option[]
  multi?: boolean
}) {
  const chosen = Array.isArray(value) ? value : [value]
  return (
    <div className="g-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <Chip
          key={o.value}
          on={chosen.includes(o.value)}
          icon={o.icon}
          onClick={() =>
            onChange(
              multi
                ? chosen.includes(o.value)
                  ? chosen.filter((x) => x !== o.value)
                  : [...chosen, o.value]
                : [o.value],
            )
          }
        >
          {o.label}
        </Chip>
      ))}
    </div>
  )
}
export function Segmented({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange(value: string): void
  options: Option[]
}) {
  const group = useRef<HTMLDivElement>(null)
  const pick = (i: number) => {
    const j = (i + options.length) % options.length
    onChange(options[j].value)
    group.current?.querySelectorAll('button')[j]?.focus()
  }
  return (
    <div ref={group} className="g-seg" role="tablist" aria-label={label}>
      {options.map((o, i) => (
        <button
          type="button"
          role="tab"
          key={o.value}
          aria-selected={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            const n =
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? options.length - 1
                  : e.key === 'ArrowRight' || e.key === 'ArrowDown'
                    ? i + 1
                    : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
                      ? i - 1
                      : null
            if (n !== null) {
              e.preventDefault()
              pick(n)
            }
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
export function DayToggles({
  label,
  value,
  onChange,
  items,
  single = false,
}: {
  label: string
  value: string[]
  onChange(value: string[]): void
  items: { value: string; short: string; full: string }[]
  single?: boolean
}) {
  return (
    <div className="g-week7" role="group" aria-label={label}>
      {items.map((o) => (
        <button
          type="button"
          className="g-wday"
          key={o.value}
          aria-label={o.full}
          aria-pressed={value.includes(o.value)}
          onClick={() =>
            onChange(
              single
                ? [o.value]
                : value.includes(o.value)
                  ? value.filter((v) => v !== o.value)
                  : [...value, o.value],
            )
          }
        >
          {o.short}
        </button>
      ))}
    </div>
  )
}
export function Answers({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange(value: string): void
  options: { value: string; label: string; shape: HourKind | 0 | 1 | 2 | 3 }[]
}) {
  return (
    <div className="g-answers" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          className="g-answer"
          key={o.value}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {typeof o.shape === 'number' ? <Ring value={o.shape} /> : <Swatch kind={o.shape} />}{' '}
          {o.label}
        </button>
      ))}
    </div>
  )
}
export function Check({
  label,
  on = false,
  onChange,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> & {
  label: string
  on?: boolean
  onChange?(value: boolean): void
}) {
  return (
    <button
      {...rest}
      type="button"
      className="g-check"
      role="checkbox"
      aria-label={label}
      aria-checked={on}
      onClick={() => onChange?.(!on)}
    >
      <i>
        <Icon name="check" small />
      </i>
    </button>
  )
}
export function Switch({
  label,
  on = false,
  onChange,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> & {
  label: string
  on?: boolean
  onChange?(value: boolean): void
}) {
  return (
    <button
      {...rest}
      type="button"
      className="g-switch"
      role="switch"
      aria-label={label}
      aria-checked={on}
      onClick={() => onChange?.(!on)}
    />
  )
}
