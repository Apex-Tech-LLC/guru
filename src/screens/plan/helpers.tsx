import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import {
  Button,
  Icon,
  IconButton,
  LinkButton,
  MiniLeaf,
  Row,
  Rows,
  Swatch,
} from '../../parts'
import { addDays, isoDate, parseIsoDate } from '../../engine/dates'
import { dayKey } from '../../engine/sky'
import { goTo } from '../../router'
import { growLeaf } from '../../lib/transition'
import { openSheet } from '../../lib/sheet'
import type { Mark, PlanDay, Turning } from '../../reading/plan'
import type { AppData, Horizon } from '../../types'
import { spanAddress, stepSpan, dayAddress } from './span'

export interface SpanProps {
  data: AppData
  now: Date
  day: Date
  weekStart: number
}
export function Range({
  title,
  span,
  day,
  now,
  weekStart,
}: Omit<SpanProps, 'data'> & { title: string; span: Horizon }) {
  const change = (at: string | null) =>
    goTo({ name: 'plan', span, at }, { replace: true })
  return (
    <div className="g-range">
      <h2 className="g-h">{title}</h2>
      {spanAddress(span, day, now, weekStart) && (
        <LinkButton onClick={() => change(null)}>This {span}</LinkButton>
      )}
      <IconButton
        icon="left"
        label={`The ${span} before`}
        onClick={() => change(stepSpan(span, day, -1, now, weekStart))}
      />
      <IconButton
        icon="right"
        label={`The next ${span}`}
        onClick={() => change(stepSpan(span, day, 1, now, weekStart))}
      />
    </div>
  )
}
export function Birthday({
  text = 'Add your birthday to see which days are strong.',
}: {
  text?: string
}) {
  return (
    <div className="g-plan-empty">
      <p className="g-voice is-s">{text}</p>
      <Button
        kind="quiet"
        size="s"
        onClick={() => goTo({ name: 'welcome', step: 1, edit: false })}
      >
        Add your birthday
      </Button>
    </div>
  )
}
export function openDay(date: string, now: Date, from: Element | null) {
  growLeaf(from, () =>
    goTo({ name: 'today', date: date === isoDate(now) ? null : date }),
  )
}
export { dayAddress }
export function Mini({
  date,
  small = false,
}: {
  date: string
  small?: boolean
}) {
  const day = parseIsoDate(date)
  return (
    <MiniLeaf
      day={dayKey(day)}
      number={day.getDate()}
      size={small ? 's' : 'm'}
    />
  )
}
export function Best({ day, long = false }: { day: PlanDay; long?: boolean }) {
  return (
    day.best && (
      <span className="g-fact">
        <Swatch kind="best" />
        Best {day.best.when}
        {long ? ` for ${day.best.title}` : ''}
      </span>
    )
  )
}
const icons = {
  meeting: 'clock',
  birthday: 'gift',
  'follow-up': 'check',
  date: 'plan',
} as const
export function Marks({
  marks,
  interactive = false,
}: {
  marks: Mark[]
  interactive?: boolean
}) {
  return (
    <>
      {marks.map((mark) => {
        const inner = (
          <>
            <Icon name={icons[mark.kind]} small />
            {mark.text}
          </>
        )
        return interactive && (mark.kind === 'meeting' || mark.personId) ? (
          <button
            className="g-fact g-mark-link"
            type="button"
            key={`${mark.kind}-${mark.id}`}
            onClick={() =>
              mark.kind === 'meeting'
                ? openSheet('prep', mark.id)
                : goTo({ name: 'people', id: mark.personId })
            }
          >
            {inner}
          </button>
        ) : (
          <span className="g-fact" key={`${mark.kind}-${mark.id}`}>
            {inner}
          </span>
        )
      })}
    </>
  )
}
export function Turnings({ rows }: { rows: Turning[] }) {
  const seen = new Set<string>()
  return (
    <Rows>
      {rows.map((r) => {
        const repeated = seen.has(r.text)
        seen.add(r.text)
        return (
          <Row
            key={r.id}
            top
            lead={<Mini date={r.date} small />}
            title={r.title}
            sub={
              repeated
                ? r.sky || undefined
                : `${r.sky ? `${r.sky}. ` : ''}${r.text}`
            }
          />
        )
      })}
    </Rows>
  )
}
export function useWidth() {
  const ref = useRef<HTMLDivElement>(null),
    [width, setWidth] = useState(280)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const resize = () => setWidth(el.getBoundingClientRect().width)
    resize()
    const obs = new ResizeObserver(resize)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return { ref, width }
}
const readings = new Map<string, unknown>()
export function useAfterPaint<T>(
  data: AppData,
  key: string,
  read: () => T,
): T | undefined {
  const evidence = useMemo(
    () =>
      JSON.stringify([
        data.profile.birth,
        data.profile.currentPlace,
        data.settings.clock,
        data.settings.readingStyle,
        data.pulses,
      ]),
    [
      data.profile.birth,
      data.profile.currentPlace,
      data.settings.clock,
      data.settings.readingStyle,
      data.pulses,
    ],
  )
  const cacheKey = `${key}/${evidence}`
  const [, redraw] = useState(0)
  useEffect(() => {
    if (readings.has(cacheKey)) return
    let timer: ReturnType<typeof setTimeout>,
      second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        timer = setTimeout(() => {
          readings.set(cacheKey, read())
          if (readings.size > 32) readings.delete(readings.keys().next().value!)
          redraw((n) => n + 1)
        }, 0)
      })
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
      clearTimeout(timer)
    }
  }, [cacheKey])
  return readings.get(cacheKey) as T | undefined
}
export function enterSave(save: () => void) {
  return (e: KeyboardEvent<HTMLDivElement>) => {
    if (
      e.key === 'Enter' &&
      !e.nativeEvent.isComposing &&
      e.target instanceof HTMLInputElement &&
      !['checkbox', 'radio'].includes(e.target.type)
    ) {
      e.preventDefault()
      save()
    }
  }
}
export function focusInvalid(box: HTMLElement | null) {
  requestAnimationFrame(() =>
    box?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
  )
}
export const endOfSpan = (day: Date, span: Horizon) =>
  span === 'week'
    ? addDays(day, 7)
    : span === 'month'
      ? new Date(day.getFullYear(), day.getMonth() + 1, 1)
      : span === 'year'
        ? new Date(day.getFullYear() + 1, 0, 1)
        : new Date(9999, 0, 1)
