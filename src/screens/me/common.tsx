// Small pieces the sheets and rows of Me share.
import type { KeyboardEvent, ReactNode } from 'react'
import { Icon } from '../../parts'

/** A sentence that says what is wrong or what did not work. It is read out when it appears. */
export function Problem({ id, children }: { id?: string; children: ReactNode }) {
  return <p className="g-error" id={id} role="alert"><Icon name="info" small />{children}</p>
}
/** What happened, said calmly and read out. */
export function Said({ children }: { children: ReactNode }) {
  return <p className="g-sub" role="status">{children}</p>
}

/** Enter in a one-line field saves the form. Never in a text area, a button or a list that takes Enter itself. */
export function saveOnEnter(save: () => void) {
  return (e: KeyboardEvent<HTMLElement>) => {
    const field = e.target as HTMLElement
    if (e.key !== 'Enter' || e.defaultPrevented || e.nativeEvent.isComposing || field.tagName !== 'INPUT' || field.closest('.g-form') !== e.currentTarget) return
    e.preventDefault()
    save()
  }
}
export const inDialog = () => document.querySelector('[role="dialog"]')

/** What is wrong with the two ends of a span of hours, each at its own field. */
export function spanProblems(from: string, to: string): [string | null, string | null] {
  if (!from || !to) return [from ? null : 'Enter a time.', to ? null : 'Enter a time.']
  return [null, from === to ? 'Choose different start and end times.' : null]
}
/** A draft is whatever the browser kept, so a field that is not text counts as empty. */
export const textOf = (value: unknown): string => typeof value === 'string' ? value : ''
