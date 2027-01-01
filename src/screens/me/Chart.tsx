import { Suspense } from 'react'
import { Button, Section, Trait } from '../../parts'
import type { AppData } from '../../types'
import { selfReading } from '../../reading/self'
import { openSheet } from '../../lib/sheet'
import { lazyPart } from '../../shell/lazy'
import { goTo } from '../../router'

const wheel = lazyPart(() => import('../charts/Wheel'))

export function AddBirthday() {
  return <Button kind="quiet" size="s" onClick={() => goTo({ name: 'welcome', step: 1, edit: false })}>Add your birthday</Button>
}

/** The three rows about you, and the door to the whole chart. With astrology terms on, the wheel stands above them. */
export default function Chart({ data }: { data: AppData }) {
  const self = selfReading(data), Wheel = wheel.component
  if (!self) return <Section title="Your chart"><p className="g-voice is-s">Add your birthday to see your chart.</p><div className="g-btns g-foot"><AddBirthday /></div></Section>
  return <Section title="Your chart">
    {data.settings.readingStyle === 'astro' && <div className="g-me-wheel"><Suspense fallback={null}><Wheel /></Suspense></div>}
    <div className="g-rows">{self.rows.map(row => <Trait key={row.id} title={row.title} source={row.source}>{row.text}</Trait>)}</div>
    {self.missing && <a className="g-link g-missing" href="#/welcome/2?edit">{self.missing}</a>}
    <div className="g-btns g-foot"><Button kind="quiet" size="s" icon="goal" onClick={() => openSheet('chart')}>Show the chart</Button></div>
  </Section>
}
