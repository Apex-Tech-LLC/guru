import { Suspense, useEffect, useState } from 'react'
import { ToastHost } from './parts'
import { checkInvite } from './engine/betaGate'
import { dayKey } from './engine/sky'
import { useNow } from './lib/now'
import { useInk } from './lib/theme'
import { isIos, isStandalone } from './lib/device'
import { useSheet } from './lib/sheet'
import { goTo, useRoute } from './router'
import { commit, getBeta, setBeta, useApp, useBeta, useStorage } from './state/store'
import Frame, { Loading, Screen } from './shell/Frame'
import SheetHost from './shell/SheetHost'
import Boundary, { ReloadNote } from './shell/Boundary'
import Recovery from './shell/Recovery'
import SaveBanner from './shell/SaveBanner'
import UpdateNote from './shell/UpdateNote'
import { screens } from './shell/screens'

function BaseInk({ top }: { top: 'ink' | 'paper' }) { useInk(dayKey(useNow()), { top }); return null }
export function App({ invite = null }: { invite?: string | null }) {
  const beta = useBeta(), route = useRoute(), data = useApp(), health = useStorage(), sheet = useSheet(), now = useNow()
  const [safari, setSafari] = useState(false), [inviteState, setInviteState] = useState<'checking' | 'right' | 'wrong'>(invite ? 'checking' : 'wrong')
  const [preloadError, setPreloadError] = useState(() => document.documentElement.hasAttribute('data-reload-needed'))
  const gateHome = !beta.unlocked && isIos() && !isStandalone() && !safari
  useEffect(() => {
    let live = true
    if (invite && !beta.unlocked) void checkInvite(invite).then(right => { if (live) setInviteState(right ? 'right' : 'wrong') }, () => { if (live) setInviteState('wrong') })
    return () => { live = false }
  }, [invite, beta.unlocked])
  useEffect(() => {
    if (!gateHome && inviteState === 'right' && !getBeta().unlocked) setBeta({ ...getBeta(), unlocked: true, at: new Date().toISOString() })
  }, [gateHome, inviteState])
  useEffect(() => {
    const fail = (event: Event) => { event.preventDefault(); setPreloadError(true) }
    window.addEventListener('vite:preloadError', fail)
    return () => window.removeEventListener('vite:preloadError', fail)
  }, [])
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
  if (preloadError) content = <ReloadNote />
  else if (recovery) content = <Recovery kind={health.read === 'newer' ? 'newer' : 'unread'} />
  else if (gateHome) { const GateHome = screens.gatehome.component; content = <GateHome invite={invite} onGoOn={() => setSafari(true)} /> }
  else if (!beta.unlocked) {
    const Gate = screens.gate.component
    content = inviteState === 'checking' ? <Loading /> : <Gate invite={inviteState === 'wrong' ? invite : null} />
  } else if (!beta.onboarded && route.name !== 'welcome') content = <Loading />
  else if (route.name === 'welcome') content = <Screen route={route} />
  const step = content !== undefined, covered = !!sheet && (beta.unlocked || recovery)
  return <div className="g-app">
    <BaseInk top={step || route.name === 'today' ? 'ink' : 'paper'} />
    <div className="g-save-slot" inert={covered}><SaveBanner /></div>
    {step ? <div className="g-step-slot" inert={covered}><Boundary name="welcome"><Suspense fallback={<Loading />}>{content}</Suspense></Boundary></div> : <Frame route={route as Exclude<typeof route, { name: 'welcome' }>} number={now.getDate()} covered={covered} />}
    {(beta.unlocked || recovery) && <SheetHost />}
    <UpdateNote /><ToastHost />
  </div>
}
