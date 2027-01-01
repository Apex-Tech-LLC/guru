import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { IconButton } from './buttons'

const closing = new Set<HTMLElement>()

export function Sheet({
  title,
  onClose,
  foot,
  children,
}: {
  title: string
  onClose(): void
  foot?: ReactNode
  children: ReactNode
}) {
  const node = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  const pulled = useRef(false)
  const previous = useRef<Element | null>(
    typeof document === 'undefined' ? null : document.activeElement,
  )
  const drag = useRef<{ y: number; t: number; distance: number } | null>(null)
  const outside = useRef(false)
  const removePullListeners = useRef<() => void>(() => {})
  close.current = onClose

  useLayoutEffect(() => {
    for (const old of closing) {
      old.remove()
      closing.delete(old)
    }
    const el = node.current!
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing) {
        e.preventDefault()
        close.current()
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  // The shell removes inert in its layout cleanup; returning focus must wait for that.
  useEffect(
    () => () => {
      if (previous.current instanceof HTMLElement) previous.current.focus({ preventScroll: true })
    },
    [],
  )

  useLayoutEffect(() => {
    const el = node.current!
    return () => {
      removePullListeners.current()
      if (pulled.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const copy = el.cloneNode(true) as HTMLElement
      copy.inert = true
      copy.setAttribute('aria-hidden', 'true')
      copy.removeAttribute('role')
      copy.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'))
      copy.classList.add('g-sheet-out')
      el.closest('.g-app')?.append(copy)
      const body = el.querySelector('.g-sheet-b')
      const copiedBody = copy.querySelector('.g-sheet-b')
      if (body && copiedBody) copiedBody.scrollTop = body.scrollTop
      const selects = el.querySelectorAll('select')
      copy.querySelectorAll('select').forEach((select, i) => {
        Array.from(select.options).forEach((option, j) => {
          option.selected = selects[i].options[j].selected
        })
      })
      closing.add(copy)
      copy.addEventListener('animationend', (e) => {
        if (e.target !== copy) return
        copy.remove()
        closing.delete(copy)
      })
    }
  }, [])

  const release = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const el = node.current!
    const quick = d.distance > 40 && d.distance / Math.max(1, performance.now() - d.t) > 0.5
    if (d.distance > el.clientHeight / 3 || quick) {
      pulled.current = true
      el.classList.remove('g-sheet-pull', 'g-sheet-settle')
      el.classList.add('g-sheet-away')
      const finish = (e: TransitionEvent) => {
        if (e.target !== el) return
        removePullListeners.current()
        close.current()
      }
      removePullListeners.current = () => {
        el.removeEventListener('transitionend', finish)
        el.removeEventListener('transitioncancel', finish)
      }
      el.addEventListener('transitionend', finish)
      el.addEventListener('transitioncancel', finish)
    } else {
      el.classList.add('g-sheet-settle')
      el.classList.remove('g-sheet-pull')
      el.style.removeProperty('--pull')
    }
  }

  return (
    <>
      <div
        className="g-veil"
        onPointerDown={(e) => {
          outside.current = e.target === e.currentTarget
        }}
        onPointerCancel={() => {
          outside.current = false
        }}
        onPointerUp={(e) => {
          if (outside.current && e.target === e.currentTarget) close.current()
          outside.current = false
        }}
      />
      <div
        ref={node}
        className="g-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <div
          className="g-sheet-h"
          onPointerDown={(e) => {
            if (innerWidth >= 700 || (e.target as Element).closest('button')) return
            drag.current = { y: e.clientY, t: performance.now(), distance: 0 }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!drag.current) return
            const distance = Math.max(0, e.clientY - drag.current.y)
            drag.current.distance = distance
            if (distance > 6) {
              node.current!.style.setProperty('--pull', `${distance}px`)
              node.current!.classList.remove('g-sheet-settle')
              node.current!.classList.add('g-sheet-pull')
            }
          }}
          onPointerUp={release}
          onPointerCancel={() => {
            if (drag.current) drag.current.distance = 0
            release()
          }}
        >
          <h2 className="g-title">{title}</h2>
          <IconButton icon="cross" label="Close" onClick={() => close.current()} />
        </div>
        <div className="g-sheet-b">{children}</div>
        {foot && <div className="g-sheet-f">{foot}</div>}
      </div>
    </>
  )
}
