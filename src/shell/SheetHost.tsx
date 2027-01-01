import { Suspense, useLayoutEffect, useRef } from 'react'
import { closeSheet, useSheet } from '../lib/sheet'
import { sheets } from './sheets'
import Boundary from './Boundary'
import { Loading } from './Frame'

const targets = 'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
export default function SheetHost() {
  const sheet = useSheet(), host = useRef<HTMLDivElement>(null)
  const returnTo = useRef<Element | null>(null), wasOpen = useRef(false)
  if (sheet && !wasOpen.current) returnTo.current = document.activeElement
  wasOpen.current = !!sheet
  useLayoutEffect(() => {
    if (!sheet) return
    const before = returnTo.current
    document.documentElement.setAttribute('data-sheet', '')
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const dialog = host.current?.querySelector<HTMLElement>('[role="dialog"]')
      if (!dialog) return
      const choices = [...dialog.querySelectorAll<HTMLElement>(targets)].filter(el => el.getClientRects().length && !el.closest('[inert]'))
      const first = choices[0], last = choices.at(-1)
      if (!first) { event.preventDefault(); dialog.focus(); return }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog) || !dialog.contains(document.activeElement) || !event.shiftKey && document.activeElement === last) {
        event.preventDefault(); (event.shiftKey ? last : first)?.focus()
      }
    }
    document.addEventListener('keydown', keydown)
    return () => {
      document.removeEventListener('keydown', keydown)
      document.documentElement.removeAttribute('data-sheet')
      queueMicrotask(() => {
        if (before instanceof HTMLElement && before.isConnected && !before.closest('[inert]')) before.focus({ preventScroll: true })
        else document.querySelector<HTMLElement>('.g-main')?.focus({ preventScroll: true })
      })
    }
  }, [!!sheet])
  if (!sheet) return null
  const Sheet = sheets[sheet.name]
  return <div className="g-sheet-host" ref={host}>
    <Boundary name={sheet.name} key={sheet.name + ':' + sheet.id}><Suspense fallback={<Loading />}><Sheet id={sheet.id} values={sheet.values} close={closeSheet} /></Suspense></Boundary>
  </div>
}
