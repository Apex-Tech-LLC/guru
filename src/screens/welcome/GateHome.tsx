import { useEffect } from 'react'
import { LinkButton, Steps } from '../../parts'
import { checkInvite } from '../../engine/betaGate'
import { browserWord, insideApp } from '../../lib/device'
import { leaveCode } from '../../lib/handover'
import InviteCode from '../../shell/InviteCode'
import { homeSteps } from '../../shell/installSteps'
import GateApp, { GateStep } from './GateApp'

type Props = { invite: string | null; onGoOn(): void }
/** An iPhone or iPad in the browser, before anything is typed: what a website saves there is deleted after seven days without a visit. Inside another app the way out comes first. */
export default function GateHome(props: Props) { return insideApp() ? <GateApp {...props} /> : <HomeScreen {...props} /> }

function HomeScreen({ invite, onGoOn }: Props) {
  const browser = browserWord()
  // Safari copies cookies, once, when GURU is added to the home screen: the code goes along
  useEffect(() => { if (invite) void checkInvite(invite).then(right => { if (right) leaveCode(invite) }, () => {}) }, [invite])
  return <GateStep say="Put GURU on your home screen first." foot={<LinkButton className="g-stop" onClick={onGoOn}>Go on in {browser === 'Safari' ? browser : 'this browser'}</LinkButton>}>
    <Steps items={[...homeSteps(navigator.userAgent), { icon: 'star', title: 'Open GURU from there', text: invite ? 'It may ask for your invite code once.' : 'You need your invite code once.' }]} />
    {invite && <InviteCode code={invite} />}
    <p className="g-sub g-foot2">{browser} deletes what a website saved when you don't open it for seven days. On the home screen it stays.</p>
  </GateStep>
}
