import type { ReactNode } from 'react'
import { Bind, Button, dayOffset, DateBlock, Fold, LinkButton, Page, StepPage, Steps, Torn, Under } from '../../parts'
import { insideApp, isIos } from '../../lib/device'
import { useNow } from '../../lib/now'
import { useInk } from '../../lib/theme'
import AppAddress from '../../shell/AppAddress'
import { insideWhy } from '../../shell/installSteps'
import { outLinks } from '../../shell/outLinks'
import { datePage, isoOf } from './WelcomeParts'
import '../../styles/screens/welcome.css'

/** The page of the gates that stand before anything is typed: the leaf with one sentence, the body, and what is at the foot. */
export function GateStep({ say, foot, children }: { say: string; foot: ReactNode; children: ReactNode }) {
  const page = datePage(isoOf(useNow())), day = page.day
  useInk(day, { top: 'ink' })
  return <StepPage day={day} top={<section className="g-leaf g-step-l"><Bind><span className="g-word">GURU</span></Bind><Torn day={dayOffset(page.date, -1)} /><Page><DateBlock page={page} /><h1 className="g-say">{say}</h1></Page><Under day={dayOffset(page.date, 1)} first /></section>} foot={foot}>{children}</StepPage>
}

/** GURU opened from a message, in the small browser of another app. It cannot go to the home screen from there, and what is saved there is not found from the real browser. */
export default function GateApp({ invite, onGoOn }: { invite: string | null; onGoOn(): void }) {
  const way = insideApp(), phone = isIos(), there = phone ? 'Safari' : 'your browser', links = outLinks(invite)
  const out = <>
    <Steps items={[{ icon: 'more', title: 'Tap the three dots', text: 'In a corner of this window. Some apps show an arrow or a compass.' }, { icon: 'web', title: 'Choose “Open in browser”', text: `Some apps say “Open in ${phone ? 'Safari' : 'Chrome'}” or “Open in external browser”.` }]} />
    <AppAddress there={there} code={invite} />
  </>
  return <GateStep say={`Open GURU in ${there} first.`} foot={<>
    {way === 'open' && <Button href={phone ? links.safari : links.android} wide size="l" icon="web">{phone ? 'Open in Safari' : 'Open in my browser'}</Button>}
    <LinkButton className="g-stop" onClick={onGoOn}>Go on here</LinkButton>
  </>}>
    {way === 'open' ? <><p className="g-voice is-s">{insideWhy}</p><Fold title="The button does nothing?">{out}</Fold></> : <>{out}<p className="g-sub g-foot2">{insideWhy}</p></>}
  </GateStep>
}
