import { Suspense, useEffect, useState } from 'react'
import { ToastHost } from './parts'
import { checkInvite, normaliseCode, stripInvite } from './engine/betaGate'
import { dayKey } from './engine/sky'
import { useNow } from './lib/now'
import { useInk } from './lib/theme'
import { isIos, isStandalone, onlyInsideApp } from './lib/device'
import { useSheet } from './lib/sheet'
import { goTo, hrefOf, useRoute } from './router'
import { commit, getBeta, setBeta, useApp, useBeta, useStorage } from './state/store'
import Frame, { Loading, Screen } from './shell/Frame'
import SheetHost from './shell/SheetHost'
import Boundary from './shell/Boundary'
import Recovery from './shell/Recovery'
import SaveBanner from './shell/SaveBanner'
import UpdateNote from './shell/UpdateNote'
import { screens } from './shell/screens'

function BaseInk({ top }: { top: 'ink' | 'paper' }) { useInk(dayKey(useNow()), { top }); return null }
/** `invite` stands in the address, `handed` came in the cookie that a browser left for GURU on the home screen. */
export function App({ invite = null, handed = null }: { invite?: string | null; handed?: string | null }) {
  if (import.meta.env.MODE === 'browser' && sessionStorage.getItem('__guru_break_app')) throw new Error('A test page failed')
  const code = invite ?? handed
  const beta = useBeta(), route = useRoute(), data = useApp(), health = useStorage(), sheet = useSheet(), now = useNow()
  const [safari, setSafari] = useState(false), [inviteState, setInviteState] = useState<'checking' | 'right' | 'wrong'>(code ? 'checking' : 'wrong')
  const gateHome = !beta.unlocked && !safari && (onlyInsideApp() || isIos() && !isStandalone())
  useEffect(() => {
    let live = true
    if (code && !beta.unlocked) void checkInvite(code).then(right => { if (live) setInviteState(right ? 'right' : 'wrong') }, () => { if (live) setInviteState('wrong') })
    return () => { live = false }
  }, [code, beta.unlocked])
  useEffect(() => {
    if (!gateHome && inviteState === 'right' && !getBeta().unlocked) setBeta({ ...getBeta(), unlocked: true, at: new Date().toISOString(), code: normaliseCode(code ?? '') })
  }, [gateHome, inviteState])
  const recovery = health.read !== 'ok', inside = !recovery && beta.unlocked && beta.onboarded
  useEffect(() => {
    if (recovery || !beta.unlocked) return
    if (!beta.onboarded && route.name !== 'welcome') { goTo({ name: 'welcome', step: 1, edit: false }, { replace: true }); return }
    if (route.name === 'people' && route.id && !data.people.some(person => person.id === route.id)) { goTo({ name: 'people', id: null }, { replace: true }); return }
  }, [recovery, beta.unlocked, beta.onboarded, route, data.people])
  useEffect(() => {
    if (inside && !data.settings.seen.opened) commit(next => { next.settings.seen.opened = new Date().toISOString() }, { undo: false })
  }, [inside, data.settings.seen.opened])
  useEffect(() => {
    const titles = { today: 'Today', plan: 'Plan', people: 'People', ask: 'Ask', me: 'Me', welcome: 'Welcome' }
    document.title = `${recovery ? 'Your data' : !beta.unlocked ? 'Welcome' : titles[route.name]} | GURU`
  }, [route.name, beta.unlocked, recovery])
  let content
  if (recovery) content = <Recovery kind={health.read === 'newer' ? 'newer' : 'unread'} />
  else if (gateHome) { const GateHome = screens.gatehome.component; content = <GateHome invite={invite} onGoOn={() => { history.replaceState(history.state, '', stripInvite(location.href)); setSafari(true) }} /> }
  else if (!beta.unlocked) {
    const Gate = screens.gate.component
    content = inviteState === 'checking' ? <Loading /> : <Gate invite={inviteState === 'wrong' ? invite : null} />
  } else if (!beta.onboarded && route.name !== 'welcome') content = <Loading />
  else if (route.name === 'welcome') { const Welcome = screens.welcome.component; content = <Screen route={route} component={Welcome} /> }
  const step = content !== undefined, covered = !!sheet && (beta.unlocked || recovery)
  return <div className="g-app">
    <BaseInk top={step || route.name === 'today' ? 'ink' : 'paper'} />
    <div className="g-save-slot" inert={covered}><SaveBanner /></div>
    {step ? <div className="g-step-slot" inert={covered}><Boundary name={recovery ? "recovery" : !beta.unlocked ? gateHome ? "gatehome" : "gate" : "welcome"} at={hrefOf(route)} whole={recovery}><Suspense fallback={<Loading />}>{content}</Suspense></Boundary></div> : <Frame route={route as Exclude<typeof route, { name: 'welcome' }>} number={now.getDate()} covered={covered} />}
    {(beta.unlocked || recovery) && <SheetHost />}
    <UpdateNote /><ToastHost />
  </div>
}
