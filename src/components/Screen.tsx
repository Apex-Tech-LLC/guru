import { useEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icons'

/** One screen: the top bar, the scrolling page and an optional fixed footer. */
export function Screen({
  title,
  back,
  action,
  footer,
  children,
  scrollKey,
}: {
  title: string
  back?: { href: string; label: string }
  action?: ReactNode
  footer?: ReactNode
  children: ReactNode
  /** Scroll to the top whenever this changes. */
  scrollKey?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.scrollTo?.(0, 0)
  }, [scrollKey])
  return (
    <>
      <header className="appbar">
        {back && (
          <a className="back" href={back.href}>
            <Icon.back />
            <span>{back.label}</span>
          </a>
        )}
        <h1 className="title" style={back ? { textAlign: 'center' } : undefined}>
          {title}
        </h1>
        {action ?? (back ? <span style={{ width: 44 }} /> : null)}
      </header>
      <div className="scroll" ref={ref} id="scroll">
        {children}
      </div>
      {footer}
    </>
  )
}
