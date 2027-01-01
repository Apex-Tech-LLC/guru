import { flushSync } from 'react-dom'
import { screenReady } from '../shell/screens'
export function growLeaf(from: Element | null, change: () => void): void {
  if (!from || !document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !screenReady('today')) { change(); return }
  from.setAttribute('data-leaf-transition', '')
  let leaf: Element | null = null
  const clean = () => { from.removeAttribute('data-leaf-transition'); leaf?.removeAttribute('data-leaf-transition') }
  try {
    const transition = document.startViewTransition(() => {
      from.removeAttribute('data-leaf-transition')
      flushSync(change)
      leaf = document.querySelector('.g-main .g-leaf')
      leaf?.setAttribute('data-leaf-transition', '')
    })
    void transition.ready.catch(() => {})
    void transition.updateCallbackDone.catch(() => {})
    void transition.finished.catch(() => {}).finally(clean)
  } catch { clean(); change() }
}
