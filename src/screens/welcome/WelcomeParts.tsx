import { useLayoutEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import { Bind, DateBlock, DateField, IconButton, Page, Progress, StepBar, Torn, Under, type LeafPage } from '../../parts'
import { moonPhase, type DayKey } from '../../engine/sky'
import { solarToLunar } from '../../engine/lunar'
import { goTo, type Route } from '../../router'
import { getBeta, setBeta } from '../../state/store'
import { useInk } from '../../lib/theme'
import type { DateBoxes } from '../../parts/DateField'

const days: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
export const keyOf = (date: Date) => days[date.getDay()]
export function datePage(date: string): LeafPage {
  const at = new Date(date + 'T12:00'), lunar = solarToLunar(at.getDate(), at.getMonth() + 1, at.getFullYear())
  return { date, day: keyOf(at), number: at.getDate(), weekday: new Intl.DateTimeFormat('en', { weekday: 'long' }).format(at), month: new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(at), say: '', lunar: { text: `${lunar.day} tháng ${lunar.month}`, moon: moonPhase(new Date(date + 'T21:00')) } }
}
export const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export function finishWelcome() {
  setBeta({ ...getBeta(), onboarded: true })
  goTo({ name: 'today', date: null }, { replace: true })
}
export type WelcomeRoute = Extract<Route, { name: 'welcome' }>
export interface StepProps { route: WelcomeRoute; day: DayKey | 'blank'; next(): void; back(): void }
export function moveStep(step: WelcomeRoute['step'], edit: boolean, replace = false) { goTo({ name: 'welcome', step, edit }, { replace }) }
export function useStepFocus(key: string | number) {
  useLayoutEffect(() => { document.querySelector<HTMLElement>('.g-step-slot h1')?.focus({ preventScroll: true }) }, [key])
}
export function useStepPage(day: DayKey | 'blank', step: number) {
  useInk(day, { top: 'ink' }); useStepFocus(step)
}
export function StepTop({ step, edit, back, next }: { step: number; edit: boolean; back(): void; next(): void }) {
  return edit ? <Bind className="g-step-h"><IconButton icon="left" label="Back" onClick={back} /></Bind> : <StepBar step={step} onBack={back} skip={{ label: 'Skip', onClick: next }} />
}
export function StepLeaf({ date, say, step, edit = false, back, question, skip, hideDate = false, children }: { date: string | null; say: string; step: number; edit?: boolean; back?: () => void; question?: string; skip?: () => void; hideDate?: boolean; children?: ReactNode }) {
  const page = date ? datePage(date) : null, day = page?.day ?? 'blank'
  useInk(day, { top: 'ink' })
  useStepFocus(question ?? step)
  return <section className="g-leaf g-step-l" data-day={day}>
    <Bind>{back && <IconButton icon="left" label="Back" onClick={back} />}{question ? <span className="g-bind-t">{question}</span> : !edit && <Progress step={step} of={6} />}{skip && !edit && <button type="button" className="g-skip" onClick={skip}>Skip</button>}</Bind>
    <Torn day={page ? days[(days.indexOf(day as DayKey) + 6) % 7] : 'wed'} />
    <Page>{page && !question && !hideDate && <DateBlock page={page} />}<h1 tabIndex={-1} className={`g-say ${question ? 'is-q' : ''}`}>{say}</h1>{children}</Page>
    <Under day={page ? days[(days.indexOf(day as DayKey) + 1) % 7] : 'fri'} first />
  </section>
}
export function BirthdayField({ boxes, onEdit, ...props }: Omit<ComponentProps<typeof DateField>, 'onChange' | 'initialBoxes' | 'onBoxesChange'> & { boxes: DateBoxes; onEdit(date: string | null, boxes: DateBoxes, wrong: string | null): void }) {
  const latest = useRef(boxes)
  return <DateField {...props} initialBoxes={boxes} onBoxesChange={value => { latest.current = value }} onChange={(date, wrong) => onEdit(date, latest.current, wrong)} />
}
