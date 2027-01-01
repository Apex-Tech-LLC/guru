import { useMemo } from 'react'
import { Button, Check, Fold, Icon, IconButton, KindTag, LinkButton, Row, Rows, Section, Swatch, Tag, TextInput, Trait, type IconName } from '../../parts'
import type { Person } from '../../types'
import type { PersonReading, TraitRow } from '../../reading/people'
import { personReading } from '../../reading/people'
import { framingFor } from '../../engine/framing'
import { isoDate } from '../../engine/dates'
import { addTo } from '../../lib/addTo'
import { openSheet } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { useNow } from '../../lib/now'
import { hrefOf } from '../../router'
import { deletePerson, addNote, markContacted, tickFollowUp } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useApp } from '../../state/store'
import { callName } from './support'
import { mailtoLink, telLink } from './ways'

/** What a "Not known" fact asks for, as the field of the form that fills it. */
const FIELD: Record<string, string> = { birthday: 'birthday', year: 'year', time: 'time', place: 'place' }

function Traits({ rows }: { rows: TraitRow[] }) {
  return <Rows>{rows.map(r => <Trait key={r.id} title={r.title} source={r.term}>{r.text}</Trait>)}</Rows>
}
function Together({ pair }: { pair: PersonReading['pair'] }) {
  const groups = [['What comes easily', pair.easy], ['What needs care', pair.hard]] as const
  return <>{groups.filter(([, rows]) => rows.length).map(([title, rows]) => <div className="g-trait" key={title}>
    <p className="g-strong">{title}</p>{rows.map(r => <p className="g-voice is-s" key={r.id}>{r.text}</p>)}</div>)}</>
}
const together = (pair: PersonReading['pair']) => pair.easy.length + pair.hard.length > 0

function Contact({ icon, href, children }: { icon: IconName; href: string; children: string }) {
  return <a className="g-btn is-quiet is-small" href={href}><Icon name={icon} small />{children}</a>
}

function FollowUp({ id, personId, text, due }: { id: string; personId: string; text: string; due: string | null }) {
  return <div className="g-row">
    <Check label={`Done: ${text}`} onChange={() => tell(tickFollowUp(personId, id), 'Follow-up done.')} />
    <button type="button" className="g-row-link" onClick={() => openSheet('follow-up', id, { with: personId })}>
      <span className="g-row-t"><b>{text}</b>{due && <span>{due}</span>}</span></button>
  </div>
}

function Next({ r, id, name }: { r: PersonReading; id: string; name: string }) {
  const n = r.next, first = r.shared[0]
  return <Section title="Next">
    {n ? <div className="g-card g-up">
      <div><p className="g-sub">{n.when}{n.until ? `, ${n.until}` : ''}</p><p className="g-h">{n.title}</p>{n.with && <p>With {n.with}</p>}</div>
      {n.hour && <><KindTag kind={n.hour.kind}>{n.hour.label}</KindTag><p className="g-voice is-s">{n.hour.text}</p></>}
      <Button wide onClick={() => openSheet('prep', n.id)}>Open prep</Button>
    </div> : <>
      <p className="g-voice is-s">Nothing planned.{first ? ` ${first.when} is good for both of you.` : ''}</p>
      <div className="g-btns g-foot"><Button kind="quiet" size="s" icon="plan" onClick={() => openSheet('meeting', null, { with: id, ...(first ? { at: first.start.toISOString() } : {}) })}>Plan time with {name}</Button></div>
    </>}
    {r.open.length > 0 && <div className="g-rows">{r.open.map(f => <FollowUp key={f.id} id={f.id} personId={id} text={f.text} due={f.due} />)}</div>}
    <LinkButton icon="plus" onClick={() => openSheet('follow-up', null, { with: id })}>Add a follow-up</LinkButton>
  </Section>
}

function Today({ r, id, name }: { r: PersonReading; id: string; name: string }) {
  return <Section title={`Today with ${name}`}>
    <p className="g-voice">{r.today}</p>
    {r.now && <p className="g-fact g-hournow"><Swatch kind={r.now.kind} />{r.now.text}</p>}
    {r.shared.length > 0 && <>
      <h3 className="g-strong g-h3">Good times for both of you</h3>
      <Rows>{r.shared.map(s => <Row key={+s.start} lead={<span className="g-mini is-s" data-day={s.key} aria-hidden="true">{s.numeral}</span>} title={s.when}
        end={<IconButton icon="add" label="Add to calendar" onClick={() => addTo({ uid: `guru-time-${id}-${+s.start}`, title: `${r.lens === 'work' ? 'Talk' : 'Time'} with ${name}`, start: s.start, end: s.end })} />} />)}</Rows>
    </>}
  </Section>
}

function HowTo({ r, p, name }: { r: PersonReading; p: Person; name: string }) {
  const couple = framingFor(p.role) === 'romantic', two = together(r.pair)
  const youTwo = two && <><h3 className="g-h g-h3">You two</h3><Together pair={r.pair} /></>
  const add = r.born === null ? 'Add the birthday' : !p.birth?.date ? 'Add the birth year' : r.signs.missing ? 'Add the birth time' : ''
  return <Section title={r.lens === 'work' ? `How to work with ${name}` : `You and ${name}`}>
    {r.rows.length ? <>
      <Traits rows={r.rows} />
      {couple && youTwo}
      {(r.more.length > 0 || (two && !couple)) && <Fold title="Go deeper">{r.more.length > 0 && <Traits rows={r.more} />}{!couple && youTwo}</Fold>}
    </> : <>
      {r.signs.missing && <p className="g-voice is-s">{r.signs.missing}</p>}
      {add && <div className="g-btns g-foot"><Button kind="quiet" size="s" icon="plus" onClick={() => openSheet('person', p.id, { field: r.born === null ? 'birthday' : p.birth?.date ? 'time' : 'year' })}>{add}</Button></div>}
    </>}
  </Section>
}

function Notes({ r, id, name }: { r: PersonReading; id: string; name: string }) {
  const [line, setLine, clear] = useDraft(`note-line:${id}`, '')
  const save = () => { if (line.trim() && tell(addNote(id, line), 'Note saved.')) clear() }
  return <Section title="Notes">
    <div className="g-addline"><TextInput aria-label="New note" placeholder={`Write a note about ${name}`} enterKeyHint="done" value={line} onChange={e => setLine(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); save() } }} /></div>
    {line.trim() && <div className="g-btns g-foot"><Button kind="quiet" size="s" onClick={save}>Save</Button></div>}
    <div className="g-rows">{r.notes.map(n => <button type="button" className="g-notes" key={n.id} onClick={() => openSheet('note', n.id, { with: id })}>
      <span className="g-note-text">{n.text}</span><span className="g-sub">{n.when}</span></button>)}</div>
  </Section>
}

function Knows({ r, id }: { r: PersonReading; id: string }) {
  return <Section title="What GURU knows"><Rows>{r.facts.map(f => f.tag === 'Not known'
    ? <Row key={f.id} title={f.title} sub={f.sub} onClick={() => openSheet('person', id, { field: FIELD[f.id] ?? 'birthday' })} end={<><Tag>{f.tag}</Tag><Icon name="right" small className="g-chev" /></>} />
    : <Row key={f.id} title={f.title} sub={f.sub} end={<Tag>{f.tag}</Tag>} />)}</Rows></Section>
}

/** One person: the page people open on the way into a room. */
export default function PersonPage({ id, wide, onBack, onDeleted }: { id: string; wide: boolean; onBack(): void; onDeleted(): void }) {
  const data = useApp(), now = useNow()
  const r = useMemo(() => personReading(data, id, now), [data, id, now])
  const p = data.people.find(x => x.id === id)
  if (!r || !p) return null
  const name = callName(data.people, p), Title = wide ? 'h2' : 'h1'
  const talkedToday = !!p.lastContact && isoDate(new Date(p.lastContact)) === isoDate(now)
  const tel = telLink(p.phone), mail = mailtoLink(p.email)
  return <>
    <header className="g-bar is-back">
      {!wide && <IconButton icon="left" label="Back to people" onClick={onBack} />}<span className="g-gap" />
      <IconButton icon="edit" label={`Edit ${name}`} onClick={() => openSheet('person', id)} />
    </header>
    <article className="g-view g-page-p">
      <header className="g-id">
        <span className="g-mini is-l" data-day={r.key} aria-hidden="true">{r.numeral ?? r.initials}</span>
        <div><Title className="g-title">{r.name}</Title><p className="g-sub">{r.sub}</p><p className="g-sub">{r.born ? `${r.born}. ` : ''}{r.countdown}.</p></div>
      </header>
      <div className="g-btns is-fill">
        <Button kind="quiet" size="s" icon="text" onClick={() => openSheet('reach', id)}>Write</Button>
        {tel && <Contact icon="phone" href={tel}>Call</Contact>}
        {mail && <Contact icon="mail" href={mail}>Email</Contact>}
      </div>
      <Next r={r} id={id} name={name} />
      <Today r={r} id={id} name={name} />
      <HowTo r={r} p={p} name={name} />
      <Notes r={r} id={id} name={name} />
      <Knows r={r} id={id} />
      {r.keep && <p className="g-keep"><Icon name="lock" small />{r.keep}</p>}
      <div className="g-last">
        {!talkedToday && <Button kind="line" wide onClick={() => tell(markContacted(id), 'GURU counts from today again.')}>I talked to {name} today</Button>}
        <a className="g-btn is-quiet is-wide" href={hrefOf({ name: 'ask', about: id })}><Icon name="ask" small />Ask GURU about {name}</a>
        <button type="button" className="g-link g-del" onClick={() => { if (tell(deletePerson(id), `${name} is removed.`)) onDeleted() }}><Icon name="trash" small />Delete {name}</button>
      </div>
    </article>
  </>
}
