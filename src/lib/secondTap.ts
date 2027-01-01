// People tap twice. When the first tap makes what they touched go away (a sheet closes, a note leaves) or puts a sheet over it, the
// second one lands on whatever stands there now: a tab opens by itself, or the new sheet closes again. That second tap is dropped.
const SOON = 400, NEAR = 24
const CONTROL = 'button,a,label,summary,input,select,textarea,[role]'

interface Tap { control: Element; x: number; y: number; at: number }
/** The control was touched again, or still stands where it was touched */
const stillThere = ({ control, x, y }: Tap, touched: Element) => control.contains(touched) || control.isConnected && control.contains(document.elementFromPoint(x, y))

export function startSecondTap(): void {
  let first: Tap | null = null, finger = false
  addEventListener('pointerdown', event => { finger = event.pointerType !== 'mouse' }, true)
  addEventListener('click', event => {
    // The keyboard, a screen reader and the app itself click without a place
    if (!event.isTrusted || !event.detail || !(event.target instanceof Element)) return
    const { clientX: x, clientY: y, timeStamp: at } = event
    // A mouse says itself that this was a double click; a finger's taps come one by one
    const second = first && (finger ? at - first.at < SOON : event.detail > 1) && Math.hypot(x - first.x, y - first.y) < NEAR
    if (second && !stillThere(first!, event.target)) { event.preventDefault(); event.stopImmediatePropagation(); return }
    first = { control: event.target.closest(CONTROL) ?? event.target, x, y, at }
  }, true)
}
