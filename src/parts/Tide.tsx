import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { Tide as TideData } from '../engine/tide'
import type { WindowRow } from '../reading/day'
import type { Settings } from '../types'
import { formatOf } from '../lib/format'
import { curveDay, curveSVG, curveSpan, windowAt, readingMinute, wallMinute } from './curve'
import { Swatch, words } from './marks'

export interface TideProps {
  tide: TideData
  windows: WindowRow[]
  meetings?: { start: Date; end: Date }[]
  now?: Date | null
  slot?: { start: Date; end: Date } | null
  height?: number | 'fill'
  labels?: boolean
  paper?: boolean
  draws?: boolean
  clock?: Settings['clock']
  onRead?(at: { time: Date; window: WindowRow | null } | null): void
}
export function Tide({
  tide,
  windows,
  meetings,
  now = null,
  slot = null,
  height = 184,
  labels = true,
  paper = false,
  draws = false,
  clock = 'auto',
  onRead,
}: TideProps) {
  const el = useRef<HTMLDivElement>(null),
    id = useId().replace(/[^a-zA-Z0-9_-]/g, ''),
    [size, setSize] = useState({
      width: 390,
      height: typeof height === 'number' ? height : 184,
      textScale: 1,
    }),
    [minute, setMinute] = useState<number | null>(null),
    [drawing, setDrawing] = useState(draws)
  const measured = useRef<{ width: number; height: number; textScale: number } | null>(null)
  const format = formatOf({ clock }),
    data = curveDay(tide, windows, meetings)
  const nowMinute = now ? Math.max(data.from, Math.min(data.to, wallMinute(now, tide.date))) : null
  useEffect(() => {
    setDrawing(draws)
  }, [draws, tide.date])
  useLayoutEffect(() => {
    const node = el.current!
    const measure = () => {
      const width = node.clientWidth,
        textScale = parseFloat(getComputedStyle(node).fontSize) / 16,
        h = height === 'fill' ? node.clientHeight : height * (labels ? textScale : 1)
      const previous = measured.current
      if (
        previous &&
        (previous.width !== width || previous.height !== h || previous.textScale !== textScale)
      )
        setDrawing(false)
      measured.current = { width, height: h, textScale }
      setSize((old) =>
        old.width === width && old.height === h && old.textScale === textScale
          ? old
          : { width, height: h, textScale },
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [height, labels])
  const at = (m: number) => {
    const time = new Date(`${tide.date}T00:00:00`)
    time.setMinutes(m)
    return {
      time,
      window: windowAt(tide, windows, m),
    }
  }
  const read = (m: number) => {
    const n = readingMinute(m, data.from, data.to)
    setMinute(n)
    onRead?.(at(n))
  }
  const stop = () => {
    setMinute(null)
    onRead?.(null)
  }
  const pointer = (clientX: number) => {
    const rect = el.current!.getBoundingClientRect()
    read(data.from + ((clientX - rect.left) / rect.width) * (data.to - data.from))
  }
  const current = minute === null ? null : at(minute),
    text = current
      ? `${format.time(current.time)}. ${current.window ? (current.window.kind === 'careful' ? `Careful. ${current.window.title}` : `${words[current.window.kind]} for ${current.window.title}`) : 'An ordinary hour'}`
      : 'Read the hours'
  return (
    <div
      ref={el}
      className={`g-tide ${height === 'fill' ? 'is-fill' : ''}`}
      data-tide={tide.date}
      data-now={nowMinute ?? ''}
      role="slider"
      tabIndex={0}
      aria-label={`The hours of ${new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date(tide.date + 'T12:00'))}`}
      aria-valuemin={data.from}
      aria-valuemax={data.to}
      aria-valuenow={minute ?? data.from}
      aria-valuetext={text}
      aria-describedby={`${id}-words`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        pointer(e.clientX)
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' || e.buttons) pointer(e.clientX)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onAnimationEnd={(e) => {
        if ((e.target as Element).classList.contains('g-draw')) setDrawing(false)
      }}
      onKeyDown={(e) => {
        const base = minute ?? data.from
        const m =
          e.key === 'Home'
            ? data.from
            : e.key === 'End'
              ? data.to
              : e.key === 'PageUp'
                ? base + 60
                : e.key === 'PageDown'
                  ? base - 60
                  : e.key === 'ArrowRight' || e.key === 'ArrowUp'
                    ? base + 10
                    : e.key === 'ArrowLeft' || e.key === 'ArrowDown'
                      ? base - 10
                      : null
        if (m !== null) {
          e.preventDefault()
          read(m)
        } else if (e.key === 'Escape') {
          e.preventDefault()
          stop()
        }
      }}
    >
      <span
        className="g-tide-svg"
        dangerouslySetInnerHTML={{
          __html: curveSVG(data, {
            id,
            W: size.width,
            H: size.height,
            textScale: size.textScale,
            formatTime: (m) => format.time(at(m).time).replace(/\u00a0/g, ' '),
            on: !paper,
            now: nowMinute,
            slot: slot ? curveSpan(tide, slot.start, slot.end) : null,
            labels,
            draws: drawing,
          }),
        }}
      />
      {minute !== null && (
        <i
          className={`g-read ${paper ? 'is-paper' : ''}`}
          style={{ left: `${((minute - data.from) / (data.to - data.from)) * 100}%` }}
        />
      )}
      <span hidden className="g-sr" id={`${id}-words`}>
        {windows
          .map((w) => `${words[w.kind]}, ${format.range(w.start, w.end)}: ${w.title}.`)
          .join(' ')}
      </span>
      {current && (
        <div className={`g-next g-tide-reading ${paper ? 'is-paper' : ''}`}>
          <Swatch kind={current.window?.kind ?? 'even'} />
          <div className="g-next-t">
            <b>{format.time(current.time)}</b>
            {current.window
              ? current.window.kind === 'careful'
                ? `Careful. ${current.window.title}`
                : `${words[current.window.kind]} for ${current.window.title}`
              : 'An ordinary hour'}
          </div>
        </div>
      )}
    </div>
  )
}
