import { useState } from 'react'
import { Bind, Button, Page, StepPage, Torn } from '../../parts'
import { checkInvite } from '../../engine/betaGate'
import { dayKey } from '../../engine/sky'
import { useNow } from '../../lib/now'
import { useInk } from '../../lib/theme'
import { deviceWord } from '../../lib/device'
import { getBeta, setBeta } from '../../state/store'
import { goTo } from '../../router'
export default function Gate({ invite }: { invite: string | null }) {
  const now = useNow(), day = dayKey(now)
  useInk(day, { top: 'ink' })
  const [code, setCode] = useState(invite ?? ''), [error, setError] = useState(invite ? 'That code did not work. Check your invitation.' : ''), [busy, setBusy] = useState(false)
  const submit = async () => {
    if (busy) return
    setBusy(true); setError('')
    try {
      if (!await checkInvite(code)) { setError('That code did not work. Check your invitation.'); return }
      const beta = getBeta()
      setBeta({ ...beta, unlocked: true, at: new Date().toISOString() })
      if (!beta.onboarded) goTo({ name: 'welcome', step: 1, edit: false }, { replace: true })
    } catch { setError('The code could not be checked. Try again.') } finally { setBusy(false) }
  }
  return <StepPage day={day} top={<section className="g-leaf"><Bind><span className="g-word">GURU</span></Bind><Torn day="blank" /><Page><h1 className="g-say">Every day has better and worse hours. GURU shows you yours.</h1></Page></section>} foot={null}>
    <form className="g-form" onSubmit={event => { event.preventDefault(); void submit() }}><div className="g-field"><label htmlFor="invite-code">Invite code</label><input id="invite-code" className="g-input" value={code} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="From your invitation" aria-invalid={!!error} aria-describedby={error ? 'invite-error' : undefined} onChange={event => setCode(event.target.value)} /></div>
    {error && <p id="invite-error" className="g-error">{error}</p>}<Button type="submit" wide busy={busy}>Open GURU</Button>
    <p className="g-sub">GURU is in a closed beta. What you enter stays on this {deviceWord()}.</p></form>
  </StepPage>
}
