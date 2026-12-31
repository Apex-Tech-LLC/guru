import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icons'
import { LunarConverter } from '../components/LunarConverter'
import { Screen } from '../components/Screen'
import { Badge, Card, FactRow } from '../components/ui'
import type { AppData, ChatCard, ChatMessage } from '../types'
import { fullDate, hhmm } from '../engine/dates'
import { ROLE_LABEL } from '../engine/framing'
import { STARTER_PROMPTS, waitingLine } from '../engine/guruCoach'
import { herePlace, myChart } from '../engine/profile'
import { lastNote, nextMove, tickLine } from '../engine/synastry'
import { PURPOSE_LABEL, dayWindows, morningGuidance, readDay, type DatePick, type Purpose } from '../engine/timing'
import { buildIcs, downloadIcs } from '../engine/ics'
import { point, signOf } from '../engine/astro'
import { clearChat, go, isChatBusy, sendChat } from '../state/actions'
import { useApp } from '../state/store'
import { AddPersonSheet } from './People'
import { useOnline } from '../pwa/PwaBanners'

export function Chat() {
  const data = useApp()
  const [text, setText] = useState('')
  const [adding, setAdding] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const busy = isChatBusy()
  const online = useOnline()
  const waiting = waitingLine(data)

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' })
  }, [data.chat.length, busy])

  function send(t = text) {
    if (!t.trim()) return
    void sendChat(t)
    setText('')
  }

  const mode = data.settings.ai?.key ? (online ? 'Your AI key, with GURU’s facts' : 'Offline coach (no connection)') : 'Offline coach'

  return (
    <Screen
      title="Chat"
      action={
        data.chat.length > 0 ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearChat}>
            Clear
          </button>
        ) : undefined
      }
      footer={
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <label htmlFor="chat-input" className="sr">
            Message GURU
          </label>
          <input id="chat-input" className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask GURU anything" autoComplete="off" />
          <button type="submit" className="iconbtn line" aria-label="Send" disabled={busy || !text.trim()}>
            <Icon.send />
          </button>
        </form>
      }
    >
      <div className="thread" aria-live="polite">
        {waiting && data.chat.length === 0 && (
          <Card title="Waiting for you" sub="GURU kept this while you were away">
            <p className="small">{waiting}</p>
          </Card>
        )}
        {data.chat.length === 0 && (
          <div>
            <h2 className="h2">Ask GURU</h2>
            <p className="small mt8" style={{ color: 'var(--mute)' }}>
              It answers from your chart, your people and your notes. {mode}.
            </p>
            <div className="opts mt16">
              {STARTER_PROMPTS.map((p) => (
                <button key={p} type="button" className="btn btn-outline" onClick={() => send(p)}>
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
        {data.chat.map((m, i) => (
          <Message key={m.id} m={m} data={data} last={i === data.chat.length - 1} onSend={send} onAdd={() => setAdding(true)} />
        ))}
        {busy && (
          <div className="typing" role="status" aria-label="GURU is writing">
            <span />
            <span />
            <span />
          </div>
        )}
        <div ref={end} />
      </div>
      {adding && <AddPersonSheet onClose={() => setAdding(false)} />}
    </Screen>
  )
}

function Message({ m, data, last, onSend, onAdd }: { m: ChatMessage; data: AppData; last: boolean; onSend: (t: string) => void; onAdd: () => void }) {
  if (m.from === 'user') return <div className="msg-user">{m.text}</div>
  return (
    <div className="msg-bot">
      {m.text.split(/\n{2,}/).map((para, i) => (
        <p key={i} style={{ whiteSpace: 'pre-line' }}>
          {para}
        </p>
      ))}
      {m.cards && m.cards.length > 0 && (
        <div className="cards-stream mt12">
          {m.cards.map((c, i) => (
            <InlineCard key={i} card={c} data={data} onAdd={onAdd} />
          ))}
        </div>
      )}
      <div className="meta mt8">
        {hhmm(new Date(m.at))} · {m.source === 'ai' ? 'AI with GURU’s facts' : m.source === 'server' ? 'Your GURU server' : 'Offline coach'}
      </div>
      {last && m.replies && m.replies.length > 0 && (
        <div className="chips mt8">
          {m.replies.map((r) => (
            <button key={r} type="button" className="chip-btn" onClick={() => onSend(r)}>
              {r}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function InlineCard({ card, data, onAdd }: { card: ChatCard; data: AppData; onAdd: () => void }) {
  const d = (('data' in card ? card.data : undefined) ?? {}) as Record<string, unknown>
  switch (card.type) {
    case 'lunar':
      return (
        <Card title="Lunar ↔ Western" sub="Vietnamese and Chinese lunar dates">
          <LunarConverter compact />
        </Card>
      )
    case 'verify':
      return (
        <Card title="Verify Match" sub="Fixed rules check a birthday before it is saved">
          <p className="small">Add the person and GURU marks each fact Verified, Estimated or Not Public.</p>
          <button type="button" className="btn btn-block mt12" onClick={onAdd}>
            <Icon.plus />
            Add Person
          </button>
        </Card>
      )
    case 'pick-date': {
      const picks = (d.picks ?? []) as DatePick[]
      const purpose = d.purpose as Purpose
      return (
        <Card title="Pick a Date" sub={PURPOSE_LABEL[purpose] ?? 'Best days ahead'}>
          {picks.map((p) => (
            <div className="fact" key={p.date}>
              <div className="grow">
                <div className="k num">{p.window?.label ?? 'Any time'}</div>
                <div className="v">{fullDate(p.date)}</div>
              </div>
              {p.window && (
                <button
                  type="button"
                  className="iconbtn line"
                  aria-label={`Add ${fullDate(p.date)} to calendar`}
                  onClick={() => downloadIcs(`guru-pick-${p.date}`, buildIcs([{ uid: `pick-${p.date}`, start: new Date(p.window!.start), end: new Date(p.window!.end), title: `${PURPOSE_LABEL[purpose]} (GURU pick)`, description: p.why }]))}
                >
                  <Icon.calendar />
                </button>
              )}
            </div>
          ))}
          <button type="button" className="linkrow" onClick={() => go('#/plan')}>
            <span>More in Plan</span>
            <Icon.chev />
          </button>
        </Card>
      )
    }
    case 'brief': {
      const chart = myChart(data.profile)
      if (!chart) return null
      const now = new Date()
      const day = readDay(chart, now)
      const w = dayWindows(chart, now, herePlace(data.profile), data.settings.readingStyle)
      const g = morningGuidance(day, w, data.settings.readingStyle)
      return (
        <Card title="Morning brief" sub={fullDate(String(d.date ?? '')) || undefined}>
          <p className="small">{g.headline}</p>
          {w.best && (
            <div className="fact">
              <div>
                <div className="k">Best window</div>
                <div className="v num">{w.best.label}</div>
              </div>
              <span className="r">
                <Badge tier={w.best.tier} />
              </span>
            </div>
          )}
          {w.careful && (
            <div className="fact">
              <div>
                <div className="k">Careful window</div>
                <div className="v num">{w.careful.label}</div>
              </div>
              <span className="r">
                <Badge tier={w.careful.tier} />
              </span>
            </div>
          )}
          <button type="button" className="linkrow" onClick={() => go('#/today')}>
            <span>Open Today</span>
            <Icon.chev />
          </button>
        </Card>
      )
    }
    case 'person': {
      const p = data.people.find((x) => x.id === d.personId)
      if (!p) return null
      const first = p.name.split(' ')[0]
      return (
        <Card title={p.name} sub={`${ROLE_LABEL[p.role]}${p.org ? ` · ${p.org}` : ''}`}>
          <div className="small">
            <span className="eyebrow">How {first} ticks</span>
            <br />
            {tickLine(p, data.settings.readingStyle)}
          </div>
          <div className="small mt8">
            <span className="eyebrow">Last note</span>
            <br />
            {lastNote(p) ?? 'No notes yet.'}
          </div>
          <div className="small mt8">
            <span className="eyebrow">Your move</span>
            <br />
            {nextMove(p)}
          </div>
          <a className="linkrow" href={`#/people/${encodeURIComponent(p.id)}`}>
            <span>Open {first}</span>
            <Icon.chev />
          </a>
        </Card>
      )
    }
    case 'facts': {
      const chart = myChart(data.profile)
      const b = data.profile.birth
      if (!chart || !b) return null
      const sun = point(chart, 'Sun')!
      const moon = point(chart, 'Moon')!
      const asc = point(chart, 'Ascendant')
      return (
        <Card title="What GURU knows about you" sub="And how sure it is">
          <FactRow fact={{ label: 'Birth date', value: fullDate(b.date), tier: b.dateTier }} />
          <FactRow fact={{ label: 'Birth time', value: b.time ?? 'Not added', tier: b.time ? b.timeTier : 'not_public' }} />
          <FactRow fact={{ label: 'Sun', value: signOf(sun.lon).name, tier: sun.tier }} />
          <FactRow fact={{ label: 'Moon', value: signOf(moon.lon).name, tier: moon.tier }} />
          <FactRow fact={asc ? { label: 'Rising sign', value: signOf(asc.lon).name, tier: asc.tier } : { label: 'Rising sign', value: 'Needs your birth time', tier: 'not_public' }} />
          <a className="linkrow" href="#/me">
            <span>Open Me</span>
            <Icon.chev />
          </a>
        </Card>
      )
    }
    default:
      return null
  }
}
