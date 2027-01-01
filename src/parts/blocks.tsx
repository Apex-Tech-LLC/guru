import type { HTMLAttributes, ReactNode } from 'react'
import { Icon } from './icons'
import { LinkButton } from './buttons'
import { Row } from './rows'
import { Tag } from './small'

export function Section({
  title,
  end,
  order,
  first = false,
  children,
}: {
  title?: string
  end?: ReactNode
  order?: number
  first?: boolean
  children: ReactNode
}) {
  return (
    <section
      className={`g-sec ${first ? 'is-first' : ''}`}
      style={order === undefined ? undefined : { order }}
    >
      {title && (
        <div className="g-sec-h">
          <h2 className="g-h">{title}</h2>
          {end}
        </div>
      )}
      {children}
    </section>
  )
}
export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={`g-card ${className}`} />
}
export function Note({
  lead,
  title,
  action,
  href,
  children,
}: {
  lead?: ReactNode
  title?: ReactNode
  action?: ReactNode
  href?: string
  children?: ReactNode
}) {
  const inside = (
    <>
      {lead}
      <p>
        {title && <b>{title}</b>}
        {children}
      </p>
      {action}
    </>
  )
  return href ? (
    <a className="g-note" href={href}>
      {inside}
    </a>
  ) : (
    <div className="g-note">{inside}</div>
  )
}
export function Trait({
  title,
  source,
  children,
}: {
  title: string
  source?: string
  children: ReactNode
}) {
  return (
    <div className="g-trait">
      <p className="g-strong">{title}</p>
      <p className="g-voice is-s">{children}</p>
      {source && <p className="g-sub">{source}</p>}
    </div>
  )
}
export function Fact({
  title,
  sub,
  tag,
  end,
  lead,
  children,
}: {
  title?: ReactNode
  sub?: ReactNode
  tag?: string
  end?: ReactNode
  lead?: ReactNode
  children?: ReactNode
}) {
  return title ? (
    <Row
      title={title}
      sub={sub}
      end={
        <>
          {tag && <Tag>{tag}</Tag>}
          {end}
        </>
      }
    />
  ) : (
    <p className="g-fact">
      {lead}
      {children}
    </p>
  )
}
export function Empty({
  title,
  text,
  children,
}: {
  title: string
  text?: string
  children?: ReactNode
}) {
  return (
    <div className="g-empty">
      <p className="g-voice">{title}</p>
      {text && <p className="g-sub">{text}</p>}
      {children}
    </div>
  )
}
export function Fold({
  title,
  open = false,
  children,
}: {
  title: string
  open?: boolean
  children?: ReactNode
}) {
  return (
    <details className="g-more" open={open}>
      <summary>
        {title}
        <Icon name="down" small />
      </summary>
      {children}
    </details>
  )
}
export function IdHeader({
  leaf,
  title,
  lines,
  end,
}: {
  leaf: ReactNode
  title: string
  lines: string[]
  end?: ReactNode
}) {
  return (
    <header className="g-id">
      {leaf}
      <div>
        <h1 className="g-title">{title}</h1>
        {lines.map((line, i) => (
          <p className="g-sub" key={i}>
            {line}
          </p>
        ))}
      </div>
      {end}
    </header>
  )
}
export function DraftNote({ onStartOver }: { onStartOver(): void }) {
  return (
    <div className="g-note is-left">
      <p>You started this earlier.</p>
      <LinkButton onClick={onStartOver}>Start over</LinkButton>
    </div>
  )
}
export function DoSkip({ do: doList, skip }: { do: string[]; skip: string[] }) {
  return (
    <section className="g-sec g-ds">
      <div className="g-ds-in">
        {(
          [
            ['check', 'Do', doList],
            ['cross', 'Skip', skip],
          ] as const
        ).map(([icon, title, items]) => (
          <div key={title}>
            <h3>
              <Icon name={icon} small />
              {title}
            </h3>
            <ul>
              {items.map((text, i) => (
                <li key={i}>{text}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
