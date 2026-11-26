// The closed-beta gate, then a short first-run setup. Nothing personal is
// shown here before the invite code is accepted.
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icons'
import { PlaceField } from '../components/PlaceField'
import { Screen } from '../components/Screen'
import { Card, Radio } from '../components/ui'
import type { Place } from '../types'
import { checkInvite, inviteFromUrl, stripInvite } from '../engine/betaGate'
import { RemoteAdapter, isValidServerUrl } from '../services/apiAdapter'
import { loadSample, updateProfile, updateSettings } from '../state/actions'
import { getData, setBeta, useBeta } from '../state/store'

export function SignIn() {
  const beta = useBeta()
  return <Screen title="Sign in">{beta.unlocked ? <Onboarding /> : <Gate />}</Screen>
}

function Gate() {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const tried = useRef(false)

  async function unlock(value: string) {
    setChecking(true)
    setError('')
    const okCode = await checkInvite(value)
    setChecking(false)
    if (okCode) {
      history.replaceState(null, '', stripInvite(location.href))
      setBeta({ unlocked: true, at: new Date().toISOString() })
    } else {
      setError('That invite code did not work. Check it and try again.')
    }
  }

  // ?invite=... in the link fills the code and unlocks straight away.
  useEffect(() => {
    if (tried.current) return
    tried.current = true
    const fromUrl = inviteFromUrl(location.search, location.hash)
    if (fromUrl) {
      setCode(fromUrl)
      void unlock(fromUrl)
    }
  }, [])

  return (
    <div className="page page-narrow" style={{ paddingTop: 32, paddingBottom: 24 }}>
      <div style={{ fontFamily: 'var(--ff)', fontSize: 28, letterSpacing: '.14em', fontWeight: 500 }}>GURU</div>
      <h2 className="h1 mt24">Closed beta</h2>
      <p className="lead mt8" style={{ color: 'var(--mute)' }}>
        Your day, your people, your timing.
      </p>
      <form
        className="stack-l mt24"
        onSubmit={(e) => {
          e.preventDefault()
          void unlock(code)
        }}
      >
        <div className="field">
          <label htmlFor="invite">Invite code</label>
          <input
            id="invite"
            className="input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="From your invite"
          />
          <div className="hint">Capital letters or small, either works.</div>
        </div>
        {error && (
          <div className="alert warn" role="alert">
            <div className="at">Not quite</div>
            <p>{error}</p>
          </div>
        )}
        <button type="submit" className="btn btn-block" disabled={checking || !code.trim()}>
          {checking ? 'Checking…' : 'Unlock GURU'}
        </button>
      </form>
      <LiveServer />
      <p className="meta mt24">We never share your birth details. They stay in your own GURU.</p>
    </div>
  )
}

/** Optional: point the app at a live GURU server and sign in with an emailed code. */
function LiveServer() {
  const [url, setUrl] = useState(getData().settings.serverUrl ?? '')
  const [email, setEmail] = useState('')
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [msg, setMsg] = useState('')
  const refs = useRef<(HTMLInputElement | null)[]>([])

  const api = () => (isValidServerUrl(url) ? new RemoteAdapter(url) : null)

  async function sendCode() {
    const a = api()
    if (!a) return setMsg('Enter the server address first. It starts with https://')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg('Enter the email you use with GURU.')
    const r = await a.requestCode(email)
    setMsg(r.ok ? 'Code sent. Check your email.' : r.error.message)
  }

  async function verify() {
    const a = api()
    const code = digits.join('')
    if (!a) return setMsg('Enter the server address first. It starts with https://')
    if (code.length !== 6) return setMsg('Enter all six digits.')
    const r = await a.verifyCode(email, code)
    if (r.ok) {
      updateSettings({ serverUrl: url, serverToken: r.data.token })
      setMsg('Signed in to your GURU server.')
    } else setMsg(r.error.code === 'bad_code' ? 'That code did not match. Check the digits, or ask for a new code.' : r.error.message)
  }

  return (
    <details className="fold mt24">
      <summary>
        <span>Connect Live GURU Server</span>
        <Icon.chev />
      </summary>
      <div className="stack-l" style={{ paddingBottom: 16 }}>
        <p className="small" style={{ color: 'var(--mute)' }}>
          Only if you run your own GURU server. Without one, GURU works fully on this device.
        </p>
        <div className="field">
          <label htmlFor="server">Server address</label>
          <input id="server" className="input" type="url" inputMode="url" placeholder="https://your-guru.example" value={url} onChange={(e) => setUrl(e.target.value.trim())} />
        </div>
        <div className="field">
          <label htmlFor="email-live">Email</label>
          <input id="email-live" className="input" type="email" placeholder="you@example.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button type="button" className="btn btn-outline btn-block" onClick={() => void sendCode()}>
          <Icon.mail />
          Email me a code
        </button>
        <div className="field">
          <label htmlFor="code1">Six-digit code</label>
          <div className="code">
            {digits.map((d, i) => (
              <input
                key={i}
                id={`code${i + 1}`}
                ref={(el) => {
                  refs.current[i] = el
                }}
                inputMode="numeric"
                maxLength={1}
                aria-label={`Digit ${i + 1}`}
                value={d}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(-1)
                  setDigits((ds) => ds.map((x, j) => (j === i ? v : x)))
                  if (v && i < 5) refs.current[i + 1]?.focus()
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus()
                }}
              />
            ))}
          </div>
          <div className="hint">The code is good for 10 minutes.</div>
        </div>
        <button type="button" className="btn btn-block" onClick={() => void verify()}>
          Sign in
        </button>
        <div className="rowflex" style={{ gap: 12 }}>
          <span className="sep" style={{ flex: 1, margin: 0 }} />
          <span className="meta">or</span>
          <span className="sep" style={{ flex: 1, margin: 0 }} />
        </div>
        <button
          type="button"
          className="btn btn-outline btn-block"
          onClick={() => setMsg('Google sign-in needs a GURU server that has it turned on. Use an emailed code for now.')}
        >
          <Icon.globe />
          Continue with Google
        </button>
        {msg && (
          <p className="small" role="status">
            {msg}
          </p>
        )}
      </div>
    </details>
  )
}

function Onboarding() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [mode, setMode] = useState<'birthday' | 'sample'>('birthday')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [place, setPlace] = useState<Place | undefined>()
  const [err, setErr] = useState('')

  function finish() {
    if (mode === 'birthday') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setErr('Enter your birth date, or choose the sample circle.')
      if (date > new Date().toISOString().slice(0, 10) || date < '1900-01-01') return setErr('That date does not look right. Check the year.')
      updateProfile({
        name: name.trim(),
        email: email.trim() || undefined,
        birth: {
          date,
          dateTier: 'verified',
          time: time || undefined,
          timeTier: time ? 'verified' : 'not_public',
          place,
          placeTier: place ? 'verified' : 'not_public',
        },
        sampleBirth: false,
        currentPlace: place,
      })
    } else {
      updateProfile({ name: name.trim(), email: email.trim() || undefined })
      loadSample()
    }
    setBeta({ unlocked: true, onboarded: true, at: new Date().toISOString() })
    location.replace('#/today')
  }

  return (
    <div className="page page-narrow" style={{ paddingTop: 24, paddingBottom: 24 }}>
      <h2 className="h1">You’re in</h2>
      <p className="lead mt8" style={{ color: 'var(--mute)' }}>
        Two quick steps and GURU is ready.
      </p>
      <div className="stack-l mt24">
        <div className="field">
          <label htmlFor="name">Your first name (optional)</label>
          <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
        </div>
        <div className="field">
          <label htmlFor="email">Email (optional)</label>
          <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
          <div className="hint">Stays on this device. Only used if you connect a GURU server later.</div>
        </div>
        <Card title="How do you want to start?">
          <div role="radiogroup" aria-label="How to start">
            <Radio label="With my birthday" sub="GURU reads your days and hours from it." checked={mode === 'birthday'} onSelect={() => setMode('birthday')} />
            <Radio
              label="With a sample circle"
              sub="Made-up people and meetings so you can look around first. You can clear them in Me."
              checked={mode === 'sample'}
              onSelect={() => setMode('sample')}
            />
          </div>
        </Card>
        {mode === 'birthday' && (
          <>
            <div className="field">
              <label htmlFor="bdate">Birth date</label>
              <input id="bdate" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} max={new Date().toISOString().slice(0, 10)} />
              <div className="hint">Western calendar. Have a lunar date? Convert it later in Me.</div>
            </div>
            <div className="field">
              <label htmlFor="btime">Birth time (optional)</label>
              <input id="btime" className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              <div className="hint">Without it GURU still works; your rising sign shows as “Needs your birth time”.</div>
            </div>
            <PlaceField label="Birth city (optional)" value={place} onChange={setPlace} />
          </>
        )}
        {err && (
          <div className="alert warn" role="alert">
            <p>{err}</p>
          </div>
        )}
        <button type="button" className="btn btn-block" onClick={finish}>
          {mode === 'sample' ? 'Load the sample circle' : 'Start using GURU'}
        </button>
      </div>
    </div>
  )
}
