import type { ReactNode } from 'react'
import { Bind, Page, StepPage, Torn, Under } from '../parts'
import { useInk } from '../lib/theme'

/** Recovery and crashes use the same grey leaf, with or without the working tabs. */
export default function Halt({ title, children, foot, inside = false }: { title: string; children: ReactNode; foot: ReactNode; inside?: boolean }) {
  useInk('blank', {top:inside ? 'paper' : 'ink'})
  const leaf = <section className="g-leaf g-step-l g-halt" data-day="blank"><Bind><span className="g-word">GURU</span></Bind><Torn day="blank" /><Page><h1 className="g-say">{title}</h1></Page><Under day="blank" first /></section>
  if (inside) return <div className="g-halt-inside" data-day="blank">{leaf}<div className="g-halt-body">{children}</div><div className="g-halt-foot">{foot}</div></div>
  return <StepPage day="blank" top={leaf} foot={foot}>{children}</StepPage>
}
