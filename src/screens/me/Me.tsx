import { IconButton, MiniLeaf, Note, LinkButton } from '../../parts'
import type { AppData } from '../../types'
import { selfReading } from '../../reading/self'
import { useNow } from '../../lib/now'
import { goTo, type ScreenProps } from '../../router'
import { useApp } from '../../state/store'
import About from './About'
import Chart, { AddBirthday } from './Chart'
import Mornings from './Mornings'
import { Record, Worked } from './Record'
import Settings from './Settings'
import YourData from './YourData'
import '../../styles/screens/me.css'

function Head({ data, self }: { data: AppData; self: ReturnType<typeof selfReading> }) {
  const { name, sampleBirth, discovery } = data.profile
  return <header className="g-id g-full">
    <MiniLeaf day={self?.key ?? 'blank'} number={self?.numeral ?? null} size="l" />
    <div>
      <h1 className="g-title">{name.trim() ? name : 'Me'}</h1>
      {self ? <p className="g-sub">{self.born}</p> : <><p className="g-sub">GURU does not know your birthday yet.</p><AddBirthday /></>}
      {self && discovery && <p className="g-sub">The time is GURU’s guess from your answers.</p>}
    </div>
    {self && !sampleBirth && <IconButton kind="wash" icon="edit" label="Edit your birth details" onClick={() => goTo({ name: 'welcome', step: 1, edit: true })} />}
  </header>
}

export default function Me(_props: ScreenProps<'me'>) {
  const data = useApp(), now = useNow(), self = selfReading(data), birthday = !!self
  return <>
    <div className="g-bar g-bar-e" />
    <div className="g-view is-two g-me">
      <Head data={data} self={self} />
      {data.profile.sampleBirth && <div className="g-sec g-full"><Note action={<LinkButton href="#/welcome/1">Use my birthday</LinkButton>}>This is a made-up birthday.</Note></div>}
      <div className="g-a">
        {birthday && <Record data={data} now={now} />}
        <Worked data={data} now={now} birthday={birthday} />
        <Chart data={data} />
      </div>
      <div className="g-b">
        <Mornings />
        <Settings />
        <YourData />
        <About />
      </div>
    </div>
  </>
}
