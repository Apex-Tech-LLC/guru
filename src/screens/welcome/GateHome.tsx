import { Bind, dayOffset, DateBlock, LinkButton, Page, StepPage, Steps, Torn, Under } from '../../parts'
import { useNow } from '../../lib/now'
import { useInk } from '../../lib/theme'
import { browserWord } from '../../lib/device'
import InviteCode from '../../shell/InviteCode'
import { homeSteps } from '../../shell/installSteps'
import { datePage, isoOf } from './WelcomeParts'
import '../../styles/screens/welcome.css'
export default function GateHome({ invite, onGoOn }: { invite: string | null; onGoOn(): void }) {
  const page = datePage(isoOf(useNow())), day = page.day
  useInk(day, { top: 'ink' })
  const browser = browserWord()
  return <StepPage day={day} top={<section className="g-leaf g-step-l"><Bind><span className="g-word">GURU</span></Bind><Torn day={dayOffset(page.date, -1)} /><Page><DateBlock page={page} /><h1 className="g-say">Put GURU on your home screen first.</h1></Page><Under day={dayOffset(page.date, 1)} first /></section>} foot={<LinkButton className="g-stop" onClick={onGoOn}>Go on in {browser === 'Safari' ? browser : 'this browser'}</LinkButton>}>
    <Steps items={[...homeSteps(navigator.userAgent), { icon: 'star', title: 'Open GURU from there', text: invite ? 'It asks for your invite code once.' : 'You need your invite code once.' }]} />
    {invite && <InviteCode code={invite} />}
    <p className="g-sub g-foot2">{browser} deletes what a website saved when you don't open it for seven days. On the home screen it stays.</p>
  </StepPage>
}
