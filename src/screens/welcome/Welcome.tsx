import { Bind, Button, Page, StepPage, Torn } from '../../parts'
import { goTo, type ScreenProps } from '../../router'
import { getBeta, setBeta } from '../../state/store'
import { useInk } from '../../lib/theme'
export default function Welcome({ route }: ScreenProps<'welcome'>) {
  useInk('blank', { top: 'ink' })
  return <StepPage day="blank" top={<section className="g-leaf"><Bind><span className="g-word">GURU</span></Bind><Torn day="blank" /><Page><h1 className="g-say">Welcome</h1></Page></section>} foot={<Button wide onClick={() => { setBeta({ ...getBeta(), onboarded: true }); goTo({ name: 'today', date: null }, { replace: true }) }}>Look around first</Button>}>
    <p>{route.step === 'find' ? 'Find my time is being prepared.' : `Step ${route.step} is being prepared.`}</p>
  </StepPage>
}
