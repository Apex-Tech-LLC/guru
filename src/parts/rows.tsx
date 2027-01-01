import type { MouseEvent, ReactNode } from 'react'
import { Icon } from './icons'
import { Check, Switch } from './choices'

export interface RowProps {
  lead?: ReactNode
  title: ReactNode
  sub?: ReactNode
  end?: ReactNode
  action?: ReactNode
  href?: string
  onClick?(event: MouseEvent<HTMLElement>): void
  top?: boolean
}
export function Rows({ children }: { children: ReactNode }) {
  return <div className="g-rows">{children}</div>
}
export function Row({ lead, title, sub, end, action, href, onClick, top }: RowProps) {
  const text = (
    <>
      {lead}
      <span className="g-row-t">
        <b>{title}</b>
        {sub && <span>{sub}</span>}
      </span>
      {end}
    </>
  )
  const cls = `g-row ${top ? 'is-top' : ''}`
  if (action)
    return (
      <div className={cls}>
        {href ? (
          <a className="g-row-link" href={href}>
            {text}
          </a>
        ) : onClick ? (
          <button className="g-row-link" type="button" onClick={onClick}>
            {text}
          </button>
        ) : (
          text
        )}
        {action}
      </div>
    )
  return href ? (
    <a className={cls} href={href}>
      {text}
    </a>
  ) : onClick ? (
    <button type="button" className={cls} onClick={onClick}>
      {text}
    </button>
  ) : (
    <div className={cls}>{text}</div>
  )
}
export function CheckRow({
  on,
  onChange,
  ...props
}: Omit<RowProps, 'lead'> & { on: boolean; onChange(value: boolean): void }) {
  return <Row {...props} lead={<Check label={String(props.title)} on={on} onChange={onChange} />} />
}
export function SwitchRow({
  on,
  onChange,
  ...props
}: Omit<RowProps, 'end'> & { on: boolean; onChange(value: boolean): void }) {
  return <Row {...props} end={<Switch label={String(props.title)} on={on} onChange={onChange} />} />
}
export function OpenRow(props: RowProps) {
  return <Row {...props} end={<Icon name="right" small className="g-chev" />} />
}
