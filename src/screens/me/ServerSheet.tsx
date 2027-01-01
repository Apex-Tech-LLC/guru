import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Button, Field, Form, LinkButton, Rows, Sheet, TextInput, toast } from '../../parts'
import { deviceWord, isIos, isStandalone } from '../../lib/device'
import { focusField, focusMissing } from '../../lib/focus'
import { openSheet, type SheetProps } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { turnOffMornings, useMorningsOn, useMorningWay } from '../../pwa/mornings'
import { RemoteAdapter, resolveServerUrl, type Envelope } from '../../services/apiAdapter'
import { cleanCode } from '../../services/signInCode'
import { updateSettings } from '../../state/actions'
import { useApp } from '../../state/store'
import CopyCard from '../../shell/CopyCard'
import { MorningSwitch } from './Mornings'
import { Problem, Said, inDialog, saveOnEnter } from './common'
import { devicesText, testText } from './say'
import { BAD_ADDRESS, hostOf, originOf, validCode, validEmail } from './server'

const EXPIRED = 'Your sign-in has run out. Sign in again.'

/** Runs a call of the server. An answer that says the sign-in is gone is the one the sheet acts on. */
function useCalls(onExpired: () => void) {
  const [busy, setBusy] = useState<string | null>(null)
  const run = async <T,>(name: string, call: () => Promise<Envelope<T>>, done: (data: T) => void, failed: (message: string) => void) => {
    if (busy) return
    setBusy(name)
    const answer = await call()
    setBusy(null)
    if (answer.ok) done(answer.data)
    else if (answer.error.code === 'unauthorized') onExpired()
    else failed(answer.error.message)
  }
  return { busy, run }
}

function Address() {
  const [text, setText] = useState(''), [problem, setProblem] = useState<string | null>(null), [busy, setBusy] = useState(false)
  const connect = async () => {
    const origin = originOf(text)
    if (!origin) { setProblem(BAD_ADDRESS); focusMissing(inDialog(), 'input'); return }
    setBusy(true); setProblem(null)
    const answer = await new RemoteAdapter(origin).me()
    setBusy(false)
    // A server that says "not signed in" is there all the same.
    if (answer.ok || answer.error.code === 'unauthorized') { const saved = updateSettings({ serverUrl: origin }); if (!saved.ok) tell(saved, '') }
    else setProblem(answer.error.message)
  }
  return <>
    <p className="g-voice is-s">Most people do not need this. A GURU server of your own can send the morning note to this {deviceWord()}, and it has a calendar that your calendar app can follow.</p>
    <Form onKeyDown={saveOnEnter(() => { void connect() })}>
      <Field label="Server address" error={problem}><TextInput type="url" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} placeholder="https://" value={text} onChange={event => { setText(event.target.value); setProblem(null) }} /></Field>
    </Form>
    <div className="g-btns g-foot"><Button busy={busy} onClick={() => { void connect() }}>Connect</Button></div>
  </>
}

function SignIn({ url, expired, onSignedIn }: { url: string; expired: boolean; onSignedIn(): void }) {
  const [email, setEmail] = useState(''), [otpId, setOtpId] = useState(''), [code, setCode] = useState('')
  const [problem, setProblem] = useState<{ field: 'email' | 'code' | 'other'; text: string } | null>(null), [said, setSaid] = useState<string | null>(null)
  const { busy, run } = useCalls(() => {})
  const api = new RemoteAdapter(url), body = useRef<HTMLFormElement>(null), asked = useRef(false)
  useEffect(() => { if (otpId && asked.current) { asked.current = false; focusField(body.current, '.g-code-in') } }, [otpId])
  const ask = () => {
    if (!validEmail(email)) { setProblem({ field: 'email', text: 'Enter the email you use with GURU.' }); focusField(body.current, 'input[type="email"]'); return }
    setProblem(null); setSaid(null)
    void run('code', () => api.requestCode(email.trim()), data => { asked.current = true; setOtpId(data.otpId); setCode(''); setSaid('Code sent. Check your email. It is good for 5 minutes.') }, text => setProblem({ field: 'other', text }))
  }
  const verify = () => {
    if (!validCode(code)) { setProblem({ field: 'code', text: 'Enter the code from your email. It has 6 to 8 digits.' }); focusField(body.current, '.g-code-in'); return }
    setProblem(null)
    void run('sign-in', () => api.verifyCode(otpId, code), data => {
      const saved = updateSettings({ serverToken: data.token })
      if (saved.ok) { toast('You are signed in to your GURU server.'); onSignedIn() } else tell(saved, '')
    }, text => setProblem({ field: 'other', text }))
  }
  const error = (field: 'email' | 'code') => problem?.field === field ? problem.text : null
  return <form ref={body} onSubmit={event => { event.preventDefault(); if (otpId) verify(); else ask() }} noValidate>
    <p className="g-voice is-s">Connected to {hostOf(url)}.</p>
    {expired && <Problem>{EXPIRED}</Problem>}
    <Form>
      <Field label="Your email" error={error('email')}><TextInput type="email" autoComplete="email" inputMode="email" autoCapitalize="none" value={email} onChange={event => { setEmail(event.target.value); setProblem(null) }} /></Field>
      {otpId && <Field label="Code" error={error('code')}><TextInput className="g-code-in" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={event => { setCode(cleanCode(event.target.value)); setProblem(null) }} /></Field>}
    </Form>
    {said && <Said>{said}</Said>}
    {problem?.field === 'other' && <Problem>{problem.text}</Problem>}
    <div className="g-btns g-foot">
      {otpId ? <Button type="submit" busy={busy === 'sign-in'}>Sign in</Button> : <Button type="submit" busy={busy === 'code'}>Email me a code</Button>}
      {otpId && <LinkButton onClick={ask}>Email me a new code</LinkButton>}
    </div>
  </form>
}

interface Feed { enabled: boolean; link: string | null }
function Connected({ url, token, onExpired }: { url: string; token: string; onExpired(): void }) {
  const way = useMorningWay(), on = useMorningsOn(), was = useRef(on), device = deviceWord()
  const [devices, setDevices] = useState(0), [test, setTest] = useState<string | null>(null), [feed, setFeed] = useState<Feed | null>(null), [feedSaid, setFeedSaid] = useState<string | null>(null), [problem, setProblem] = useState<string | null>(null)
  const { busy, run } = useCalls(onExpired), api = new RemoteAdapter(url, token)
  useEffect(() => {
    const left = was.current && !on
    was.current = on
    // The server may still be hearing that this device has left, so its own count would come too early
    if (left) { setDevices(n => Math.max(0, n - 1)); return }
    let live = true
    void new RemoteAdapter(url, token).pushStatus().then(answer => {
      if (!live) return
      if (answer.ok) setDevices(answer.data.devices)
      else if (answer.error.code === 'unauthorized') onExpired()
    })
    return () => { live = false }
  }, [url, token, on])
  const feedCall = (name: string, enable: boolean, rotate?: boolean) => {
    setProblem(null); setFeedSaid(null)
    void run(name, () => api.setCalendarFeed(enable, rotate), data => {
      setFeed({ enabled: data.enabled, link: data.feed_url ? resolveServerUrl(url, data.feed_url) : null })
      setFeedSaid(!data.enabled ? 'The calendar link is off. The old link no longer works.' : data.feed_url ? null : 'The link was shown once, when it was made.')
    }, setProblem)
  }
  const sendTest = () => { setProblem(null); setTest(null); void run('test', () => api.pushTest(), data => setTest(testText(data.sent ?? 0, data.failed ?? 0)), setProblem) }
  const home = isIos() && !isStandalone()
  return <>
    {way === 'push' ? <Rows><MorningSwitch /></Rows> : <div className="g-server-way">
      <p>{home ? `Add GURU to your home screen first. Then your server can send notes to this ${device}.` : 'This browser cannot show notes from a server.'}</p>
      {home && <div className="g-btns g-foot"><Button kind="quiet" size="s" onClick={() => openSheet('install')}>Show me how</Button></div>}
    </div>}
    {devices > 0 && <p className="g-sub g-server-n">Notes go to {devicesText(devices)}.</p>}
    <div className="g-btns g-foot"><Button kind="quiet" size="s" busy={busy === 'test'} onClick={sendTest}>Send a test note</Button></div>
    {test && <Said>{test}</Said>}
    <p className="g-server-cal">Your server has a calendar of its own. A private link lets your calendar app follow it. Anyone with the link can see it, so keep it to yourself.</p>
    {feed?.link && <div className="g-feed"><CopyCard lead="Copy it now. GURU does not show it again. " shown={feed.link} copy={feed.link} /></div>}
    {feedSaid && <Said>{feedSaid}</Said>}
    <div className="g-btns g-foot">
      {feed?.enabled ? <>
        <Button kind="quiet" size="s" busy={busy === 'new'} onClick={() => feedCall('new', true, true)}>New link</Button>
        <Button kind="quiet" size="s" busy={busy === 'off'} onClick={() => feedCall('off', false)}>Turn off</Button>
      </> : <Button kind="quiet" size="s" busy={busy === 'make'} onClick={() => feedCall('make', true)}>Make a link</Button>}
    </div>
    {feed?.enabled && <p className="g-sub g-foot">New link: the old one stops working.</p>}
    {problem && <Problem>{problem}</Problem>}
  </>
}

export default function ServerSheet({ close }: SheetProps) {
  const { settings } = useApp(), { serverUrl, serverToken } = settings
  const [expired, setExpired] = useState(false), [leaving, setLeaving] = useState<'out' | 'all' | null>(null)
  const view = !serverUrl ? 'address' : serverToken && !expired ? 'connected' : 'sign-in'
  const body = useRef<HTMLDivElement>(null), shown = useRef(view)
  useLayoutEffect(() => {
    if (shown.current === view) return
    shown.current = view
    focusField(body.current, 'input,button,a')
  }, [view])
  const device = deviceWord()
  const leave = async (all: boolean) => {
    if (leaving) return
    setLeaving(all ? 'all' : 'out')
    // This device stops its notes first, and the sign-in goes even when the server cannot be reached.
    await turnOffMornings().catch(() => {})
    const saved = updateSettings({ serverToken: undefined, ...all ? { serverUrl: undefined } : {}, morning: { on: false } })
    setLeaving(null); setExpired(false)
    if (saved.ok) toast(all ? `Your server is disconnected. GURU still works on this ${device}.` : `You are signed out. GURU still works on this ${device}.`)
    else tell(saved, '')
  }
  let main: ReactNode
  if (view === 'address') main = <Address />
  else if (view === 'sign-in') main = <SignIn url={serverUrl!} expired={expired} onSignedIn={() => setExpired(false)} />
  else main = <Connected url={serverUrl!} token={serverToken!} onExpired={() => setExpired(true)} />
  return <Sheet title="Your own GURU server" onClose={close} foot={<Button wide onClick={close}>Done</Button>}>
    <div ref={body}>
      {main}
      {serverUrl && <div className="g-btns g-foot">
        {serverToken && <Button kind="quiet" size="s" busy={leaving === 'out'} onClick={() => { void leave(false) }}>Sign out</Button>}
        <Button kind="quiet" size="s" busy={leaving === 'all'} onClick={() => { void leave(true) }}>Disconnect</Button>
      </div>}
    </div>
  </Sheet>
}
