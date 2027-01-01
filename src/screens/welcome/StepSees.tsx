import { useMemo } from 'react'
import { Button, MiniLeaf, Note, StepPage, Trait } from '../../parts'
import { selfReading } from '../../reading/self'
import { useApp } from '../../state/store'
import { useNow } from '../../lib/now'
import { morningReading } from './reading'
import { StepLeaf, type StepProps } from './WelcomeParts'

export default function StepSees({ route, day, next, back }: StepProps) {
  const data = useApp(), now = useNow(), self = useMemo(() => selfReading(data), [data.profile, data.settings])
  const reading = useMemo(() => morningReading(data, now), [data, now])
  return <StepPage day={day} top={<StepLeaf date={data.profile.birth?.date ?? null} step={3} edit={route.edit} back={back} skip={next} say={self?.line ?? 'Your birthday is enough to start.'} />} foot={<Button size="l" wide onClick={next}>Next</Button>}>
    <Note lead={<MiniLeaf day={reading.day.key} number={reading.day.numeral} size="s" />} title={reading.title}>{reading.hour ?? reading.day.line}</Note>
    <div className="g-rows g-foot">{self?.rows.map(row => <Trait key={row.id} title={row.title} source={row.source}>{row.text}</Trait>)}</div>
    {self?.missing && <p className="g-sub g-foot">{self.missing}</p>}
  </StepPage>
}
