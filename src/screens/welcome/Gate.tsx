import { useRef, useState } from 'react'
import { Bind, Button, dayOffset, DateBlock, Page, Torn } from '../../parts'
import { checkInvite, normaliseCode } from '../../engine/betaGate'
import { useNow } from '../../lib/now'
import { useInk } from '../../lib/theme'
import { deviceWord } from '../../lib/device'
import { getBeta, setBeta } from '../../state/store'
import { goTo } from '../../router'
import { datePage, isoOf } from './WelcomeParts'
import GateCurve from './GateCurve'
import '../../styles/screens/welcome.css'
export default function Gate({ invite }: { invite: string | null }) {
  const now = useNow(), page = datePage(isoOf(now)), day = page.day
  useInk(day, { top: 'ink' })
  const [code, setCode] = useState(invite ?? ''), [error, setError] = useState(invite ? 'That code did not work. Check your invitation.' : ''), [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const submit = async () => {
    if (busy) return
    setBusy(true); setError('')
    try {
      if (!await checkInvite(code.trim())) { setError('That code did not work. Check your invitation.'); input.current?.focus(); return }
      const beta = getBeta()
      setBeta({ ...beta, unlocked: true, at: new Date().toISOString(), code: normaliseCode(code) })
      if (!beta.onboarded) goTo({ name: 'welcome', step: 1, edit: false }, { replace: true })
    } catch { setError('The code could not be checked. Try again.') } finally { setBusy(false) }
  }
  return <main className="g-gate-o"><section className="g-leaf g-gate"><Bind><span className="g-word">GURU</span></Bind><Torn day={dayOffset(page.date, -1)} /><Page><DateBlock page={page} /><h1 className="g-say">Every day has better and worse hours. GURU shows you yours.</h1>
    <GateCurve />
    <form className="g-gate-f" onSubmit={event => { event.preventDefault(); void submit() }}><div className="g-field"><label htmlFor="invite-code">Invite code</label><input ref={input} id="invite-code" className="g-input" value={code} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="From your invitation" aria-invalid={!!error} aria-describedby={error ? 'invite-error' : undefined} onChange={event => setCode(event.target.value)} />{error && <p id="invite-error" className="g-error">{error}</p>}</div>
    <Button type="submit" kind="white" size="l" wide busy={busy}>Open GURU</Button>
    <p>GURU is in a closed beta. What you enter stays on this {deviceWord()}.</p></form>
  </Page></section></main>
}
