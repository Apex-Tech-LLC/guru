import { useRef, useState } from 'react'
import { Bind, Button, dayOffset, DateBlock, LinkButton, Page, StepPage, Steps, Torn, Under } from '../../parts'
import { useNow } from '../../lib/now'
import { useInk } from '../../lib/theme'
import { datePage, isoOf } from './WelcomeParts'
import '../../styles/screens/welcome.css'
export default function GateHome({ invite, onGoOn }: { invite: string | null; onGoOn(): void }) {
  const page = datePage(isoOf(useNow())), day = page.day
  useInk(day, { top: 'ink' })
  const [copied, setCopied] = useState(false), code = useRef<HTMLElement>(null)
  const browser = /CriOS|EdgiOS|FxiOS/.test(navigator.userAgent) ? 'this browser' : 'Safari'
  const share = /CriOS/.test(navigator.userAgent) ? 'Tap Share beside the address, or open the three dots and choose Share.' : /EdgiOS/.test(navigator.userAgent) ? 'Open the menu at the bottom and tap Share.' : /FxiOS/.test(navigator.userAgent) ? 'Open the menu and tap Share.' : 'In Safari. Some phones hide it behind the three dots.'
  const copy = async () => {
    try { await navigator.clipboard.writeText(invite!); setCopied(true) }
    catch { const range = document.createRange(); if (code.current) { range.selectNodeContents(code.current); const selection = getSelection(); selection?.removeAllRanges(); selection?.addRange(range) } }
  }
  return <StepPage day={day} top={<section className="g-leaf g-step-l"><Bind><span className="g-word">GURU</span></Bind><Torn day={dayOffset(page.date, -1)} /><Page><DateBlock page={page} /><h1 className="g-say">Put GURU on your home screen first.</h1></Page><Under day={dayOffset(page.date, 1)} first /></section>} foot={<LinkButton className="g-stop" onClick={onGoOn}>Go on in {browser}</LinkButton>}>
    <Steps items={[{ icon: 'share', title: 'Tap Share', text: share }, { icon: 'home', title: 'Choose “Add to Home Screen”', text: 'Leave “Open as Web App” on, then tap Add.' }, { icon: 'star', title: 'Open GURU from there', text: invite ? 'It asks for your invite code once.' : 'You need your invite code once.' }]} />
    {invite && <div className="g-note"><p>Your invite code<b ref={code}>{invite}</b></p><Button size="s" icon="copy" onClick={() => { void copy() }}>{copied ? 'Copied.' : 'Copy'}</Button></div>}
    <p className="g-sub g-foot2">{browser === 'Safari' ? 'Safari' : 'This browser'} deletes what a website saved when you don't open it for seven days. On the home screen it stays.</p>
  </StepPage>
}
