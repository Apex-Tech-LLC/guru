import { Button, Card, Icon, LinkButton, Section } from '../parts'
import { isoDate } from '../engine/dates'
import { saveBackupAndSay } from '../lib/backup'
import { deviceWord, keepNote } from '../lib/device'
import { useNow } from '../lib/now'
import { openSheet } from '../lib/sheet'
import { promptInstall, useInstall } from '../pwa/install'
import { useRoute } from '../router'
import { commit, useApp, useStorage } from '../state/store'
import { homeNote, type HomeNoteCard } from './notes'

/** The note goes, and the cursor goes to where the page begins. */
function focusHeading(): void {
  const heading = document.querySelector<HTMLElement>('.g-app h1')
  if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }) }
}
const handedOut = (result: string) => result === 'shared' || result === 'downloaded'

export default function HomeNote() {
  const data = useApp(), now = useNow(), route = useRoute(), install = useInstall(), banner = useStorage().write !== 'ok'
  const card = homeNote({ data, now, keep: keepNote(), install, device: deviceWord(), banner, today: route.name === 'today' && (!route.date || route.date === isoDate(now)) })
  if (!card) return null
  const notNow = (later: HomeNoteCard['seen']) => { commit(d => { d.settings.seen[later.key] = later.value }, { undo: false }); focusHeading() }
  const act = () => {
    if (card.kind === 'keep') openSheet('install')
    else if (card.kind === 'calendar') openSheet('calendar-out')
    else if (card.kind === 'backup') void saveBackupAndSay().then(result => { if (handedOut(result)) focusHeading() })
    else void promptInstall().then(result => { if (result !== 'none') focusHeading() })
  }
  const later = <LinkButton onClick={() => notNow(card.seen)}>Not now</LinkButton>
  if (card.kind === 'install') return <Section order={0}><Card className="g-get">
    <img className="g-getpic" src={`${import.meta.env.BASE_URL}pwa-192x192.png`} alt="" width={56} height={56} />
    <div><p className="g-strong">{card.title}</p><p className="g-sub">{card.text}</p><div className="g-btns"><Button size="s" onClick={act}>{card.button}</Button>{later}</div></div>
  </Card></Section>
  return <Section order={0}><div className="g-note is-do">
    <Icon name={card.kind === 'keep' ? 'home' : card.kind === 'calendar' ? 'plan' : 'save'} />
    <p><b>{card.title}</b>{card.text}</p>
    <Button size="s" onClick={act}>{card.button}</Button>{later}
  </div></Section>
}
