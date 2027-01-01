import { useEffect, useRef, useSyncExternalStore, type HTMLAttributes } from 'react'
import { Icon } from './icons'

export interface ToastOptions {
  action?: string
  onAction?(): void
  stay?: boolean
}
interface Message extends ToastOptions {
  text: string
  id: number
}
let short: Message | null = null,
  stay: Message | null = null,
  serial = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((f) => f())
const snapshot = () => short ?? stay
function dismiss(id: number) {
  if (short?.id === id) short = null
  if (stay?.id === id) stay = null
  emit()
}
export function toast(text: string, options: ToastOptions = {}) {
  const message = { text, ...options, id: ++serial }
  if (options.stay) stay = message
  else short = message
  emit()
}

export function ToastMessage({
  text,
  action,
  close = false,
  onAction,
  onClose,
  announce = true,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  text: string
  action?: string
  close?: boolean
  onAction?(): void
  onClose?(): void
  announce?: boolean
}) {
  return (
    <div {...rest} className="g-toast" role={announce ? 'status' : undefined}>
      <span>{text}</span>
      {action && (
        <button type="button" onClick={onAction}>
          {action}
        </button>
      )}
      {close && (
        <button type="button" className="g-toast-x" aria-label="Close" onClick={onClose}>
          <Icon name="cross" small />
        </button>
      )}
    </div>
  )
}

export function ToastHost() {
  const message = useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => {
        listeners.delete(f)
      }
    },
    snapshot,
    () => null,
  )
  const host = useRef<HTMLDivElement>(null)
  const remaining = useRef(0),
    start = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pauses = useRef(new Set<string>())
  const pause = (why: string) => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
      remaining.current -= Date.now() - start.current
    }
    pauses.current.add(why)
  }
  const resume = (why: string) => {
    pauses.current.delete(why)
    if (message && !message.stay && !pauses.current.size && timer.current === null) {
      start.current = Date.now()
      timer.current = setTimeout(() => dismiss(message.id), Math.max(0, remaining.current))
    }
  }
  useEffect(() => {
    remaining.current = message?.action ? 8000 : 4000
    pauses.current.clear()
    const node = host.current?.firstElementChild
    if (node?.matches(':hover')) pauses.current.add('pointer')
    if (node?.contains(document.activeElement)) pauses.current.add('focus')
    resume('reset')
    return () => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
    }
  }, [message?.id])

  return (
    <div ref={host} className="g-toast-host" aria-live="polite" aria-atomic="true">
      {message && (
        <ToastMessage
          announce={false}
          text={message.text}
          action={message.action}
          close={message.stay}
          onAction={() => {
            message.onAction?.()
            dismiss(message.id)
          }}
          onClose={() => dismiss(message.id)}
          onPointerEnter={() => pause('pointer')}
          onPointerLeave={() => resume('pointer')}
          onFocus={() => pause('focus')}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) resume('focus')
          }}
        />
      )}
    </div>
  )
}
