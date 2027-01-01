import type { ReactNode } from 'react'
import { Icon, type IconName } from './icons'
import type { HourKind } from '../reading/shared'
import { Swatch } from './marks'
export function Wave() {
  return (
    <svg className="g-wave" viewBox="0 0 64 20" aria-hidden="true">
      <path d="M-32 15C-26 15-24 5-16 5S-6 15 0 15 8 5 16 5 26 15 32 15 40 5 48 5 58 15 64 15 72 5 80 5 90 15 96 15" />
    </svg>
  )
}
export function Ring({ value }: { value: 0 | 1 | 2 | 3 }) {
  return <i className="g-ring" data-v={value} />
}
export function Dots({ done, of }: { done: number; of: number }) {
  return (
    <span className="g-dots" aria-hidden="true">
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i < done ? 'is-on' : ''} />
      ))}
    </span>
  )
}
export function Progress({ step, of = 6 }: { step: number; of?: number }) {
  return (
    <div
      className="g-prog"
      role="progressbar"
      aria-valuenow={step}
      aria-valuemin={1}
      aria-valuemax={of}
      aria-label={`Step ${step} of ${of}`}
    >
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i < step ? 'is-on' : ''} />
      ))}
    </div>
  )
}
export function Steps({ items }: { items: { icon: IconName; title: string; text?: string }[] }) {
  return (
    <ol className="g-steps">
      {items.map((s, i) => (
        <li key={i}>
          <span className="g-start-i">
            <Icon name={s.icon} />
          </span>
          <p>
            <b>{s.title}</b>
            {s.text && <span>{s.text}</span>}
          </p>
        </li>
      ))}
    </ol>
  )
}
export function Banner({
  title,
  text,
  action,
}: {
  title: string
  text: string
  action: ReactNode
}) {
  return (
    <div className="g-banner" role="alert">
      <span>
        <b>{title}</b>
        {` ${text}`}
      </span>
      {action}
    </div>
  )
}
export function Counts({ items }: { items: { value: number; label: string }[] }) {
  return (
    <ul className="g-counts">
      {items.map((item, i) => (
        <li key={i}>
          <b>{item.value}</b>
          {item.label}
        </li>
      ))}
    </ul>
  )
}
export function Tag({ children }: { children: ReactNode }) {
  return <span className="g-tag">{children}</span>
}
export function Legend({
  items,
}: {
  items: { kind?: HourKind; lead?: ReactNode; label: string }[]
}) {
  return (
    <div className="g-legend">
      {items.map((item, i) => (
        <span key={i}>
          {item.kind ? <Swatch kind={item.kind} /> : item.lead}
          {item.label}
        </span>
      ))}
    </div>
  )
}
