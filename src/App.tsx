import { useEffect } from 'react'
import { Icon } from './components/Icons'
import { ToastHost } from './components/ui'
import { unreadCount } from './engine/inbox'
import { PwaBanners } from './pwa/PwaBanners'
import { useRoute, type Tab } from './router'
import { Chat } from './screens/Chat'
import { Me } from './screens/Me'
import { People } from './screens/People'
import { PersonDetail } from './screens/PersonDetail'
import { Plan } from './screens/Plan'
import { SignIn } from './screens/SignIn'
import { Today } from './screens/Today'
import { syncInbox } from './state/actions'
import { useApp, useBeta } from './state/store'

const TABS: { id: Tab; label: string; icon: keyof typeof Icon }[] = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'plan', label: 'Plan', icon: 'plan' },
  { id: 'people', label: 'People', icon: 'people' },
  { id: 'chat', label: 'Chat', icon: 'chat' },
  { id: 'me', label: 'Me', icon: 'me' },
]

const TITLES: Record<string, string> = { today: 'Today', plan: 'Plan', people: 'People', chat: 'Chat', me: 'Me', signin: 'Sign in' }

export function App() {
  const beta = useBeta()
  const route = useRoute()
  const data = useApp()
  const inside = beta.unlocked && beta.onboarded

  // Locked: the gate is the only screen. Unlocked: no way back to the gate.
  useEffect(() => {
    if (!inside && route.name !== 'signin') {
      const q = location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?')) : ''
      location.replace(`#/signin${q}`)
    } else if (inside && route.name === 'signin') {
      location.replace('#/today')
    }
  }, [inside, route.name])

  useEffect(() => {
    document.title = `${TITLES[route.name] ?? 'GURU'} · GURU`
  }, [route.name])

  // Write the morning brief and other notes once the app opens, then hourly.
  useEffect(() => {
    if (!inside) return
    syncInbox()
    const id = setInterval(() => syncInbox(), 60 * 60 * 1000)
    return () => clearInterval(id)
  }, [inside, data.profile.birth?.date, data.people.length, data.meetings.length])

  if (!inside) {
    return (
      <div className="app">
        <div className="main">
          <PwaBanners />
          <SignIn />
        </div>
        <ToastHost />
      </div>
    )
  }

  const tab = route.name === 'signin' ? 'today' : route.name
  const unread = unreadCount(data.inbox)
  let screen
  if (tab === 'people' && route.parts[0]) screen = <PersonDetail id={route.parts[0]} />
  else if (tab === 'plan') screen = <Plan />
  else if (tab === 'people') screen = <People />
  else if (tab === 'chat') screen = <Chat />
  else if (tab === 'me') screen = <Me />
  else screen = <Today />

  return (
    <div className="app">
      <nav className="rail" aria-label="Places">
        <div className="mark">GURU</div>
        {TABS.map((t) => {
          const I = Icon[t.icon]
          return (
            <a key={t.id} className="navitem" href={`#/${t.id}`} aria-current={tab === t.id ? 'page' : undefined}>
              <I />
              <span>{t.label}</span>
              {t.id === 'today' && unread > 0 && (
                <span className="count" style={{ marginLeft: 'auto' }} aria-label={`${unread} unread`}>
                  {unread}
                </span>
              )}
            </a>
          )
        })}
        <div className="who">
          <strong>{data.profile.name || 'Beta tester'}</strong>
          Closed beta
        </div>
      </nav>
      <div className="main">
        <PwaBanners />
        {screen}
        <nav className="tabbar" aria-label="Places">
          {TABS.map((t) => {
            const I = Icon[t.icon]
            return (
              <a key={t.id} className="tab" href={`#/${t.id}`} aria-current={tab === t.id ? 'page' : undefined}>
                <I />
                <span>{t.label}</span>
              </a>
            )
          })}
        </nav>
        <ToastHost />
      </div>
    </div>
  )
}
