import { flushSync } from 'react-dom'

/** Puts the cursor into the first field that matches and brings it into view. */
export function focusField(root: ParentNode | null | undefined, selector: string): void {
  const field = root?.querySelector<HTMLElement>(selector)
  field?.focus({ preventScroll: true })
  field?.scrollIntoView({ block: 'center', behavior: 'instant' })
}

/** The same from a tap that has just found something missing: the message is drawn first, and the cursor moves inside that tap.
    One frame later an iPhone keeps its keyboard closed, and words typed meanwhile land in the wrong field. */
export function focusMissing(root: ParentNode | null | undefined, selector = '[aria-invalid="true"]'): void {
  flushSync(() => {})
  focusField(root, selector)
}
