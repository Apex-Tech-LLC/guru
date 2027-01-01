import type { ReactNode } from 'react'
import type { DayKey } from '../engine/sky'
import type { Face, HourKind, Level } from '../reading/shared'
const HUMP = 'M0 28C9 28 10 4 18 4S27 28 36 28',
  FLAT = 'M0 19C7 19 10 14 18 14S29 19 36 19'
const SWATCH: Record<HourKind, string> = {
  best: `<path data-f="best" d="${HUMP}Z"/>`,
  good: `<path data-f="good" d="${HUMP}Z"/><path data-f="line" d="M9.500 18.500C12 11 13.500 5 18 5S24 11 26.500 18.500"/>`,
  even: `<path data-f="even" d="${FLAT}V28H0Z"/><path data-f="thin" d="${FLAT}"/>`,
  careful: `<path data-f="thin" d="M3 17L8.4 11.6M3 23.2 11.1 15.1M4.9 27.5L13.8 18.6M11.2 27.4 17.5 21.1M17.4 27.4L32.9 11.9M23.5 27.5 32.9 18.1M29.7 27.5L32.9 24.3"/><path data-f="line" d="M3 7L5.5 7.6L8 9.5L10.5 12.6L13 16L15.5 18.5L18 19.5L20.5 18.5L23 16L25.5 12.6L28 9.5L30.5 7.6L33 7"/>`,
}

export const words: Record<HourKind, string> = {
  best: 'Best',
  good: 'Good',
  even: 'Ordinary',
  careful: 'Careful',
}
export function Swatch({ kind }: { kind: HourKind }) {
  return (
    <svg
      className="g-sw"
      data-k={kind}
      viewBox="0 0 36 30"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: SWATCH[kind] }}
    />
  )
}
export function Cell({
  level,
  size = 'tiny',
  children,
}: {
  level: Level
  size?: 'tiny' | 'day' | 'date' | 'key'
  children?: ReactNode
}) {
  return (
    <i className={`g-cell is-${size}`} data-l={level}>
      {children}
    </i>
  )
}
export function MiniLeaf({
  day,
  number,
  size = 'm',
}: {
  day: DayKey | 'blank'
  number: number | null
  size?: 's' | 'm' | 'l'
}) {
  return (
    <span
      className={`g-mini ${size === 'm' ? '' : `is-${size}`}`}
      data-day={day}
      aria-hidden="true"
    >
      {number ?? '?'}
    </span>
  )
}
export function PersonMark({
  face,
  size = 'm',
}: {
  face: Pick<Face, 'key' | 'initials'>
  size?: 's' | 'm' | 'l'
}) {
  return (
    <span
      className={`g-mark ${size === 'm' ? '' : `is-${size}`}`}
      data-day={face.key}
      aria-hidden="true"
    >
      {face.initials}
    </span>
  )
}
export function Moon({ lit, waxing, r = 9 }: { lit: number; waxing: boolean; r?: number }) {
  const k = Math.max(0, Math.min(1, lit > 1 ? lit / 100 : lit)),
    rx = (r * Math.abs(1 - 2 * k)).toFixed(2),
    c = r + 1
  return (
    <svg
      className="g-moon"
      width={2 * c}
      height={2 * c}
      viewBox={`0 0 ${2 * c} ${2 * c}`}
      aria-hidden="true"
    >
      <circle
        cx={c}
        cy={c}
        r={r}
        fill="currentColor"
        fillOpacity=".18"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity=".8"
      />
      {k < 0.02 ? null : k > 0.98 ? (
        <circle cx={c} cy={c} r={r} fill="currentColor" />
      ) : (
        <path
          d={`M${c} ${c - r}A${r} ${r} 0 0 1 ${c} ${c + r}A${rx} ${r} 0 0 ${k < 0.5 ? 0 : 1} ${c} ${c - r}Z`}
          fill="currentColor"
          transform={waxing ? undefined : `matrix(-1 0 0 1 ${2 * c} 0)`}
        />
      )}
    </svg>
  )
}
export function KindTag({ kind, children }: { kind: HourKind; children?: ReactNode }) {
  return (
    <span className="g-kindtag">
      <Swatch kind={kind} />
      {children ?? words[kind]}
    </span>
  )
}
