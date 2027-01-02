import { memo, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Bar, Button, Chip, Icon, IconButton, LinkButton, Row, Rows, Wave } from '../../parts'
import { send, stopWriting, useService } from '../../ask/chat'
import { whyLine, type Why } from '../../ask/service'
import { startersFor } from '../../ask/starters'
import { firstName } from '../../engine/names'
import { formatOf } from '../../lib/format'
import { useNow } from '../../lib/now'
import { openSheet } from '../../lib/sheet'
import { useMovement, type ScreenProps } from '../../router'
import { useApp } from '../../state/store'
import type { AppData, ChatMessage } from '../../types'
import '../../styles/screens/ask.css'
import { serviceName } from '../me/say'
import { callName } from '../people/support'
import Cards from './Cards'
import Composer from './Composer'
import { NO_INTERNET_LINE, OFFLINE_LINE, ONLINE_LINE, dayLines, headingFor, placeholderFor } from './cardText'

/** How many messages are drawn, and how many more "Show earlier messages" adds. */
const PAGE = 30
/** A conversation is drawn again when its data changes; the clock alone does it only this often. */
const SLOT = 15 * 60000

const subscribeOnline = (notify: () => void) => {
  addEventListener('online', notify); addEventListener('offline', notify)
  return () => { removeEventListener('online', notify); removeEventListener('offline', notify) }
}
const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true)

interface MessageProps {
  message: ChatMessage; data: AppData; now: Date; slot: number
  /** The quiet line where a new day begins */
  day?: string
  /** A GURU's answer that an AI service is writing now */
  writing: boolean
  /** Why GURU's own answer stands where a service's should have been */
  why?: Why
  /** The next questions, under the newest answer only */
  replies: boolean
}

const sameMessage = (a: MessageProps, b: MessageProps) =>
  a.message === b.message && a.data === b.data && a.slot === b.slot && a.day === b.day && a.writing === b.writing && a.why === b.why && a.replies === b.replies

/** One message. Drawn again only when it or the data it shows changes: the clock ticks every minute. */
const Message = memo(function Message({ message, data, now, day, writing, why, replies }: MessageProps) {
  const line = day && <p className="g-dayline">{day}</p>
  if (message.from === 'user') return <>{line}<p className="g-mine" data-m={message.id}><span className="g-sr">You: </span>{message.text}</p></>
  if (writing) return <>{line}<div className="g-says g-wait" role="status"><Wave /><p className="g-sub">GURU is writing</p><Button kind="quiet" size="s" onClick={stopWriting}>Stop</Button></div></>
  const asked = message.replies?.filter(text => typeof text === 'string' && text.trim()) ?? []
  return <>{line}
    <div className="g-says">
      {message.text && <p className="g-voice is-s">{message.text}</p>}
      <Cards message={message} data={data} now={now} />
      {why && <p className="g-sub g-why">{whyLine(why, data.settings.ai ? serviceName(data.settings.ai) : 'your AI service')}{why === 'key' && <> <LinkButton onClick={() => openSheet('ai')}>Use another key</LinkButton></>}</p>}
    </div>
    {replies && asked.length > 0 && <div className="g-chips g-nextq">{asked.slice(0, 3).map(text => <Chip key={text} onClick={() => send(text)}>{text}</Chip>)}</div>}
  </>
}, sameMessage)

export default function Ask({ route }: ScreenProps<'ask'>) {
  const data = useApp(), now = useNow(), movement = useMovement(), service = useService(), online = useOnline()
  const f = formatOf(data.settings), slot = Math.floor(+now / SLOT), today = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`
  const person = route.about ? data.people.find(p => p.id === route.about) : undefined
  const about = person ? callName(data.people, person) : null
  const [shown, setShown] = useState(PAGE), earlier = useRef<number | null>(null)

  const all = data.chat, drawn = useMemo(() => all.slice(-shown), [all, shown])
  const days = useMemo(() => dayLines(drawn, now, f), [drawn, today, f]) // eslint-disable-line react-hooks/exhaustive-deps
  const starters = useMemo(() => startersFor(data, now, person?.id ?? null), [data, person, slot]) // eslint-disable-line react-hooks/exhaustive-deps
  const newest = all[all.length - 1], question = [...all].reverse().find(m => m.from === 'user')
  const atEnd = !!person && all.length > 0

  const ai = data.settings.ai, has = !!ai && !!(ai.key || ai.baseUrl)
  const honest = !has ? OFFLINE_LINE : online ? ONLINE_LINE(serviceName(ai!)) : NO_INTERNET_LINE
  const name = data.profile.name.trim() ? firstName(data.profile.name) : ''

  // The newest question stands at the top, as far as the page allows. `Screen` scrolls to the top after this effect, so the lift waits for it.
  // Coming back from a page that a card opened, the page stands where it was.
  const target = atEnd ? 'start' : question?.id ?? null, seen = useRef<string | null | undefined>(undefined)
  useLayoutEffect(() => {
    const first = seen.current === undefined
    if (!first && seen.current === target) return
    seen.current = target
    if (first && movement.kind === 'restore') return
    queueMicrotask(() => {
      const there = target === 'start' ? document.querySelector('[data-start]') : target ? document.querySelector(`[data-m="${target}"]`) : null
      there?.scrollIntoView({ block: 'start' })
    })
  }, [target, movement])

  // "Show earlier messages" keeps what is on the screen where it is.
  useLayoutEffect(() => {
    if (earlier.current === null) return
    window.scrollTo(0, document.documentElement.scrollHeight - earlier.current)
    earlier.current = null
  }, [shown])
  const more = () => { earlier.current = document.documentElement.scrollHeight - window.scrollY; setShown(count => count + PAGE) }

  const start = <div data-start>
    <p className="g-voice g-start">{headingFor(name, about)}</p>
    <Rows>{starters.map(s => <Row key={s.text} lead={<span className="g-start-i"><Icon name={s.icon} /></span>} title={s.text} sub={s.sub} onClick={() => send(s.text)} />)}</Rows>
  </div>

  return <>
    <div className="g-ask">
      <Bar title="Ask" end={<IconButton icon="more" label="More" onClick={() => openSheet('ask-more')} />} />
      <div className="g-view">
        <p className="g-sub g-honest">{honest}</p>
        {all.length === 0 ? start : <div className="g-talk" role="log" aria-label="Conversation">
          {all.length > drawn.length && <Button kind="quiet" size="s" onClick={more}>Show earlier messages</Button>}
          {drawn.map(message => <Message key={message.id} message={message} data={data} now={now} slot={slot} day={days.get(message.id)}
            writing={service.writing === message.id} why={service.why?.id === message.id ? service.why.why : undefined} replies={!atEnd && message === newest} />)}
          {atEnd && start}
        </div>}
      </div>
    </div>
    <Composer placeholder={placeholderFor(about)} />
  </>
}
