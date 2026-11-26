// Small shared pieces: tier badge, fact row, card, sheet, switch, toast.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Fact, Tier } from '../types'
import { TIER_CLASS, TIER_LABEL } from '../engine/tiers'
import { Icon } from './Icons'

export function Badge({ tier }: { tier: Tier }) {
  return <span className={`badge ${TIER_CLASS[tier]}`}>{TIER_LABEL[tier]}</span>
}

export function FactRow({ fact }: { fact: Fact }) {
  return (
    <div className="fact">
      <div>
        <div className="k">{fact.label}</div>
        <div className="v">{fact.value}</div>
      </div>
      <span className="r">
        <Badge tier={fact.tier} />
      </span>
    </div>
  )
}

export function Card({
  title,
  sub,
  action,
  children,
  className = '',
  id,
}: {
  title?: ReactNode
  sub?: ReactNode
  action?: ReactNode
  children?: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section className={`card ${className}`} id={id}>
      {(title || action) && (
        <div className="ch">
          <div className="grow">
            {title && <h3 className="ct">{title}</h3>}
            {sub && <div className="cd">{sub}</div>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Section({ title, meta, children }: { title: ReactNode; meta?: ReactNode; children: ReactNode }) {
  return (
    <section className="section" style={{ borderTop: '1px solid var(--ink-rule)', paddingTop: 12 }}>
      <div className="shd">
        <h2 className="h2">{title}</h2>
        {meta && <span className="meta">{meta}</span>}
      </div>
      {children}
    </section>
  )
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [onClose])
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="sh">
          <span className="t">{title}</span>
          <button type="button" className="iconbtn" aria-label="Close" onClick={onClose}>
            <Icon.close />
          </button>
        </div>
        <div className="sb">{children}</div>
      </div>
    </>
  )
}

export function Switch({ label, sub, checked, onChange }: { label: string; sub?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="switch" onClick={() => onChange(!checked)}>
      <span>
        {label}
        {sub && <span className="meta" style={{ display: 'block' }}>{sub}</span>}
      </span>
      <span className="track" aria-hidden="true" />
    </button>
  )
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
  small,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
  small?: boolean
}) {
  return (
    <div className={`seg${small ? ' sm' : ''}`} role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Radio({ label, sub, checked, onSelect }: { label: string; sub?: string; checked: boolean; onSelect: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={checked} className="radio" onClick={onSelect}>
      <span className="dot" aria-hidden="true" />
      <span>
        {label}
        {sub && <span className="sub">{sub}</span>}
      </span>
    </button>
  )
}

let toastSetter: ((t: string | null) => void) | null = null

export function toast(text: string): void {
  toastSetter?.(text)
}

export function ToastHost() {
  const [t, setT] = useState<string | null>(null)
  useEffect(() => {
    toastSetter = setT
    return () => {
      toastSetter = null
    }
  }, [])
  useEffect(() => {
    if (!t) return
    const id = setTimeout(() => setT(null), 2600)
    return () => clearTimeout(id)
  }, [t])
  return t ? (
    <div className="toast" role="status" aria-live="polite">
      {t}
    </div>
  ) : (
    <div className="sr" role="status" aria-live="polite" />
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h3 className="h3">{title}</h3>
      {children && <p>{children}</p>}
    </div>
  )
}
