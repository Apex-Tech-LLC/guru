import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './icons'
import { Wave } from './small'
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  kind?: 'ink' | 'quiet' | 'white' | 'line'
  size?: 's' | 'm' | 'l'
  wide?: boolean
  icon?: IconName
  busy?: boolean
  /** A real link that looks like the button: some windows only follow a link that was tapped. */
  href?: string
}
export function Button({
  kind = 'ink',
  size = 'm',
  wide,
  icon,
  busy,
  href,
  className = '',
  children,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps) {
  const look = `g-btn ${kind === 'ink' ? '' : `is-${kind}`} ${size === 's' ? 'is-small' : size === 'l' ? 'is-big' : ''} ${wide ? 'is-wide' : ''} ${className}`
  if (href) return (
    <a {...(rest as unknown as AnchorHTMLAttributes<HTMLAnchorElement>)} href={href} className={look}>
      {icon ? <Icon name={icon} small /> : null}
      {children}
    </a>
  )
  return (
    <button
      {...rest}
      type={type}
      className={look}
      aria-busy={busy || undefined}
      onClick={(e) => {
        if (busy) {
          e.preventDefault()
          return
        }
        onClick?.(e)
      }}
    >
      {busy ? <Wave /> : icon ? <Icon name={icon} small /> : null}
      {children}
    </button>
  )
}
export function IconButton({
  icon,
  label,
  kind = 'plain',
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName
  label: string
  kind?: 'plain' | 'wash'
}) {
  return (
    <button
      {...rest}
      type={type}
      className={`g-ib ${kind === 'wash' ? 'is-wash' : ''} ${className}`}
      aria-label={label}
    >
      <Icon name={icon} />
    </button>
  )
}
export function LinkButton({
  icon,
  href,
  children,
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: IconName
  href?: string
  children?: ReactNode
}) {
  return href ? (
    <a
      {...(rest as unknown as AnchorHTMLAttributes<HTMLAnchorElement>)}
      className={`g-link ${className}`}
      href={href}
    >
      {children}
      {icon && <Icon name={icon} small />}
    </a>
  ) : (
    <button {...rest} type={type} className={`g-link ${className}`}>
      {children}
      {icon && <Icon name={icon} small />}
    </button>
  )
}
