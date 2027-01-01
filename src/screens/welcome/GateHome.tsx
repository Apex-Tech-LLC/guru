import { Bind, Button, Page, StepPage, Steps, Torn, toast } from '../../parts'
import { dayKey } from '../../engine/sky'
import { useNow } from '../../lib/now'
import { useInk } from '../../lib/theme'
export default function GateHome({ invite, onGoOn }: { invite: string | null; onGoOn(): void }) {
  const day = dayKey(useNow())
  useInk(day, { top: 'ink' })
  return <StepPage day={day} top={<section className="g-leaf"><Bind><span className="g-word">GURU</span></Bind><Torn day="blank" /><Page><h1 className="g-say">Put GURU on your home screen first.</h1></Page></section>} foot={<Button kind="quiet" wide onClick={onGoOn}>Go on in Safari</Button>}>
    <Steps items={[{ icon: 'share', title: 'Tap Share', text: 'In Safari. Some phones hide it behind the three dots.' }, { icon: 'add', title: 'Choose “Add to Home Screen”', text: 'Leave “Open as Web App” on, then tap Add.' }, { icon: 'star', title: 'Open GURU from there', text: 'It asks for your invite code once.' }]} />
    {invite && <div className="g-home-code"><p>Your invite code<br /><strong>{invite}</strong></p><Button size="s" onClick={() => { void navigator.clipboard.writeText(invite).then(() => toast('Copied'), () => toast('Copy the code shown here.')) }}>Copy</Button></div>}
    <p className="g-sub">Safari deletes what a website saved when you don't open it for seven days. On the home screen it stays.</p>
  </StepPage>
}
