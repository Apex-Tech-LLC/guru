// Email-code sign-in for a live GURU server: ask for a code, then enter it.
// Used on the sign-in screen and in Me.
import { useState, type ReactNode } from 'react'
import { Icon } from './Icons'
import { RemoteAdapter, isValidServerUrl } from '../services/apiAdapter'

/** Keeps digits only, so a pasted "123 456" or an autofilled code works. */
export function cleanCode(v: string): string {
  return v.replace(/\D/g, '').slice(0, 8)
}

export function EmailCodeForm({
  url,
  onSignedIn,
  extra,
}: {
  url: string
  onSignedIn: (token: string, email?: string) => void
  /** Anything to show under the sign-in button, such as another way in. */
  extra?: ReactNode
}) {
  const [email, setEmail] = useState('')
  const [otpId, setOtpId] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const api = () => (isValidServerUrl(url) ? new RemoteAdapter(url) : null)

  async function sendCode() {
    const a = api()
    if (!a) return setMsg('Enter the server address first. It starts with https://')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMsg('Enter the email you use with GURU.')
    setBusy(true)
    setMsg('')
    const r = await a.requestCode(email.trim())
    setBusy(false)
    if (r.ok) {
      setOtpId(r.data.otpId)
      setCode('')
      setMsg('Code sent. Check your email. It is good for 5 minutes.')
    } else setMsg(r.error.message)
  }

  async function verify() {
    const a = api()
    if (!a) return setMsg('Enter the server address first. It starts with https://')
    if (!otpId) return setMsg('Ask for a code first.')
    if (code.length < 6) return setMsg('Enter the code from your email. It has 6 to 8 digits.')
    setBusy(true)
    setMsg('')
    const r = await a.verifyCode(otpId, code)
    setBusy(false)
    if (r.ok) {
      setMsg('Signed in to your GURU server.')
      onSignedIn(r.data.token, r.data.email)
    } else setMsg(r.error.message)
  }

  return (
    <div className="stack-l">
      <div className="field">
        <label htmlFor="email-live">Email</label>
        <input id="email-live" className="input" type="email" placeholder="you@example.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <button type="button" className="btn btn-outline btn-block" disabled={busy} onClick={() => void sendCode()}>
        <Icon.mail />
        {otpId ? 'Email me a new code' : 'Email me a code'}
      </button>
      <form
        className="stack-l"
        onSubmit={(e) => {
          e.preventDefault()
          void verify()
        }}
      >
        <div className="field">
          <label htmlFor="otp-code">Code from your email</label>
          <input
            id="otp-code"
            className="input"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={8}
            placeholder="12345678"
            value={code}
            onChange={(e) => setCode(cleanCode(e.target.value))}
            style={{ textAlign: 'center', fontSize: 24, fontWeight: 600, letterSpacing: '.18em' }}
          />
          <div className="hint">6 to 8 digits. The code is good for 5 minutes. You can paste it.</div>
        </div>
        <button type="submit" className="btn btn-block" disabled={busy || !otpId}>
          Sign in
        </button>
      </form>
      {extra}
      {msg && (
        <p className="small" role="status">
          {msg}
        </p>
      )}
    </div>
  )
}
