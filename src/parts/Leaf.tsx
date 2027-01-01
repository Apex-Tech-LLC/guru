import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useId,
  type ReactNode,
} from 'react'
import type { DayKey } from '../engine/sky'
import type { Level } from '../reading/shared'
import { Bind, Torn, Page, Under } from './frame'
import { IconButton } from './buttons'
import { Cell, Moon } from './marks'

export interface LeafPage {
  date: string
  day: DayKey | 'blank'
  number: number | null
  weekday: string
  month: string
  lunar?: { text: string; moon: { lit: number; waxing: boolean } } | null
  kind?: { text: string; level: Level } | null
  say: string
  children?: ReactNode
}
export const dayOffset = (date: string, n: number): DayKey => {
  const d = new Date(date + 'T12:00')
  d.setDate(d.getDate() + n)
  return (['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const)[d.getDay()]
}
export function DateBlock({ page }: { page: LeafPage }) {
  return (
    <div className="g-date">
      <b className="g-num">{page.number ?? '?'}</b>
      <div className="g-date-t">
        <span className="g-date-w">{page.weekday}</span>
        <span>{page.month}</span>
        {page.lunar && (
          <span className="g-date-l" aria-label={`Lunar date ${page.lunar.text}`}>
            <Moon lit={page.lunar.moon.lit} waxing={page.lunar.moon.waxing} r={7} />
            {page.lunar.text}
          </span>
        )}
        {page.kind && (
          <span className="g-kind">
            <Cell level={page.kind.level} />
            {page.kind.text}
          </span>
        )}
      </div>
    </div>
  )
}
function Content({ page, onSnapshot }: { page: LeafPage; onSnapshot?(): void }) {
  useLayoutEffect(() => () => onSnapshot?.(), [page.date])
  return (
    <Page>
      <DateBlock page={page} />
      <p className={`g-say ${page.say.length > 84 ? 'is-long' : ''}`}>{page.say}</p>
      {page.children}
    </Page>
  )
}
export function Leaf({
  page,
  title,
  onPrev,
  onNext,
  onShare,
  tear,
}: {
  page: LeafPage
  title: string
  onPrev?(): void
  onNext?(): void
  onShare?(): void
  tear?: { page: LeafPage; dir: 'on' | 'back'; pace: 'day' | 'step'; onDone(): void }
}) {
  const [finished, setFinished] = useState<typeof tear>(),
    moving = useRef<HTMLDivElement>(null),
    done = useRef<typeof tear>(undefined)
  const end = useCallback(() => {
    if (tear && done.current !== tear) {
      done.current = tear
      setFinished(tear)
      tear.onDone()
    }
  }, [tear])
  const clonePrefix = useId().replace(/[^a-zA-Z0-9_-]/g, '') + '-old-'
  const leaf = useRef<HTMLElement>(null),
    oldPage = useRef<HTMLElement | null>(null),
    activeTear = useRef<typeof tear>(undefined)
  const turning = !!tear && finished !== tear
  useLayoutEffect(() => {
    if (turning && activeTear.current !== tear && moving.current && oldPage.current) {
      const copy = oldPage.current.cloneNode(true) as HTMLElement
      const ids = new Map<string, string>()
      copy.querySelectorAll('[id]').forEach((n) => {
        ids.set(n.id, clonePrefix + n.id)
        n.id = clonePrefix + n.id
      })
      copy.querySelectorAll('*').forEach((n) => {
        for (const a of n.getAttributeNames()) {
          let value = n.getAttribute(a)!
          for (const [before, after] of ids)
            value = value.replaceAll(`url(#${before})`, `url(#${after})`)
          if (a === 'aria-describedby')
            value = value
              .split(' ')
              .map((id) => ids.get(id) ?? id)
              .join(' ')
          n.setAttribute(a, value)
        }
      })
      moving.current.replaceChildren(copy)
      activeTear.current = tear
    }
    oldPage.current = leaf.current
      ?.querySelector<HTMLElement>(':scope > .g-page')
      ?.cloneNode(true) as HTMLElement | null
  }, [page, turning])
  useEffect(() => {
    if (!turning) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      end()
      return
    }
    // The first leaf of a day tears before anyone has touched the page, and a phone refuses to buzz then
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(8)
    document.addEventListener('pointerdown', end, { once: true })
    return () => document.removeEventListener('pointerdown', end)
  }, [turning, end])
  return (
    <section
      ref={leaf}
      className="g-leaf"
      data-day={page.day}
      data-date={page.date}
      aria-label={`${page.weekday}, ${page.number} ${page.month}`}
      onAnimationEnd={(e) => {
        const element = tear?.dir === 'back' ? moving.current?.nextElementSibling : moving.current
        if (e.target === element) end()
      }}
    >
      <Bind>
        <h1>{title}</h1>
        <IconButton icon="left" label="The day before" onClick={onPrev} />
        <IconButton icon="right" label="The next day" onClick={onNext} />
        <IconButton icon="share" label="Share this day" onClick={onShare} />
      </Bind>
      <Torn day={dayOffset(page.date, -1)} />
      {turning && tear && (
        <div
          ref={moving}
          className={`g-tear ${tear.dir === 'back' ? 'is-back' : tear.pace === 'step' ? 'is-fast' : ''}`}
          data-day={tear.page.day}
          aria-hidden="true"
          inert
        >
          <Content page={tear.page} />
        </div>
      )}
      <Content
        key={page.date}
        page={page}
        onSnapshot={() => {
          oldPage.current = leaf.current
            ?.querySelector<HTMLElement>(':scope > .g-page')
            ?.cloneNode(true) as HTMLElement | null
        }}
      />
      <Under day={dayOffset(page.date, 1)} first />
      <Under day={dayOffset(page.date, 2)} />
    </section>
  )
}
