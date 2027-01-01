import { Suspense, useLayoutEffect, useRef } from 'react'
import { readAddress } from '../router'
import { closeSheet, useSheet } from '../lib/sheet'
import { sheets } from './sheets'
import Boundary from './Boundary'
import { Loading } from './Frame'

export default function SheetHost() {
  const sheet = useSheet()
  const returnTo = useRef<Element | null>(null), wasOpen = useRef(false)
  if (sheet && !wasOpen.current) returnTo.current = document.activeElement
  wasOpen.current = !!sheet
  useLayoutEffect(() => {
    if (!sheet) return
    const before = returnTo.current
    document.documentElement.setAttribute('data-sheet', '')
    return () => {
      document.documentElement.removeAttribute('data-sheet')
      queueMicrotask(() => {
        if (before instanceof HTMLElement && before.isConnected && !before.closest('[inert]')) before.focus({ preventScroll: true })
        else document.querySelector<HTMLElement>('.g-main')?.focus({ preventScroll: true })
      })
    }
  }, [!!sheet])
  if (!sheet) return null
  const Sheet = sheets[sheet.name].component
  return <div className="g-sheet-host">
    <Boundary name={sheet.name} at={readAddress()} key={sheet.name + ':' + sheet.id}><Suspense fallback={<Loading />}><Sheet id={sheet.id} values={sheet.values} close={closeSheet} /></Suspense></Boundary>
  </div>
}
