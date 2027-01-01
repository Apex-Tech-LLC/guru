import type { HTMLAttributes, ReactNode } from 'react'
import type { DayKey } from '../engine/sky'
import { Icon } from './icons'
import { IconButton } from './buttons'
import { Progress } from './small'
export function Bar({
  title,
  back,
  end,
}: {
  title: string
  back?: { label: string; onClick(): void }
  end?: ReactNode
}) {
  return (
    <header className={`g-bar ${back ? 'is-back' : ''}`}>
      {back && <IconButton icon="left" label={back.label} onClick={back.onClick} />}
      <h1 className="g-title">{title}</h1>
      {end}
    </header>
  )
}
export type TabName = 'today' | 'plan' | 'people' | 'ask' | 'me'
export function Tabs({
  current,
  number = 7,
  hrefs,
}: {
  current: TabName
  number?: number
  hrefs: Record<TabName, string>
}) {
  return (
    <nav className="g-tabs" aria-label="Main">
      <span className="g-rail-w">GURU</span>
      {(['today', 'plan', 'people', 'ask', 'me'] as const).map((t) => (
        <a
          className="g-tab"
          href={hrefs[t]}
          key={t}
          aria-current={t === current ? 'page' : undefined}
        >
          <span className="g-tab-i">
            {t === 'today' ? <span className="g-tab-d">{number}</span> : <Icon name={t} />}
          </span>
          {t[0].toUpperCase() + t.slice(1)}
        </a>
      ))}
    </nav>
  )
}
export function StepPage({
  day,
  top,
  foot,
  children,
}: {
  day: DayKey | 'blank'
  top: ReactNode
  foot: ReactNode
  children: ReactNode
}) {
  return (
    <div className="g-step" data-day={day}>
      {top}
      <main className="g-step-b">{children}</main>
      <footer className="g-step-f">{foot}</footer>
    </div>
  )
}
export function StepBar({
  step,
  of = 6,
  onBack,
  skip,
}: {
  step: number
  of?: number
  onBack?: () => void
  skip?: { label: string; onClick(): void }
}) {
  return (
    <header className="g-bind g-step-h">
      {onBack && <IconButton icon="left" label="Back" onClick={onBack} />}
      <Progress step={step} of={of} />
      {skip ? (
        <button type="button" className="g-skip" onClick={skip.onClick}>
          {skip.label}
        </button>
      ) : (
        <span className="g-skip" />
      )}
    </header>
  )
}
export function Bind({ children, className = '', ...rest }: HTMLAttributes<HTMLElement>) {
  return (
    <header {...rest} className={`g-bind ${className}`}>
      {children}
    </header>
  )
}
export function Torn({ day }: { day: DayKey | 'blank' }) {
  return <i className="g-torn" data-day={day} />
}
export function Page({ children, className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={`g-page ${className}`}>
      {children}
    </div>
  )
}
export function Under({ day, first = false }: { day: DayKey | 'blank'; first?: boolean }) {
  return <i className={`g-under ${first ? 'is-1' : ''}`} data-day={day} />
}
