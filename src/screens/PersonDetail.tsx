import { useState } from 'react'
import { Icon } from '../components/Icons'
import { Screen } from '../components/Screen'
import { Wheel } from '../components/Wheel'
import { Badge, Card, Empty, FactRow, Sheet, toast } from '../components/ui'
import type { Circle, Person, Pronoun, Role } from '../types'
import { fullDate, hhmm, relativeDay, shortDate } from '../engine/dates'
import { PERSONAL_ROLES, ROLE_LABEL, WORK_ROLES } from '../engine/framing'
import { CIRCLE_LABEL, birthdayWhen, daysSinceContact, daysToBirthday, initials, isGoingCold } from '../engine/people'
import { myChart } from '../engine/profile'
import { howTheyTick, personChart, personFacts, reading } from '../engine/synastry'
import { addNote, deletePerson, go, markContacted, savePerson, formPatch, sendChat } from '../state/actions'
import { useApp } from '../state/store'

export function PersonDetail({ id }: { id: string }) {
  const data = useApp()
  const p = data.people.find((x) => x.id === id)
  const [note, setNote] = useState('')
  const [twoChart, setTwoChart] = useState(false)
  const [editing, setEditing] = useState(false)
  if (!p)
    return (
      <Screen title="Person" back={{ href: '#/people', label: 'People' }}>
        <div className="page">
          <Empty title="This person is not here">They may have been removed.</Empty>
        </div>
      </Screen>
    )
  const first = p.name.split(' ')[0]
  const me = myChart(data.profile)
  const style = data.settings.readingStyle
  const r = reading(me, p, style)
  const theirChart = personChart(p)
  const now = new Date()
  const since = daysSinceContact(p, now)
  const bday = daysToBirthday(p, now)
  const upcoming = data.meetings
    .filter((m) => m.attendeeIds.includes(p.id) && new Date(m.start).getTime() > now.getTime())
    .sort((a, b) => a.start.localeCompare(b.start))[0]
  const tick = howTheyTick(p, style)
  const workplace = r.framing === 'workplace'

  async function shareText(title: string, text: string) {
    try {
      if (navigator.share) await navigator.share({ title, text })
      else {
        await navigator.clipboard.writeText(text)
        toast('Copied. Paste it anywhere.')
      }
    } catch {
      /* the person closed the share sheet */
    }
  }

  const appLink = `${location.origin}${location.pathname}`
  const card = [`${p.name} · ${ROLE_LABEL[p.role]}${p.org ? `, ${p.org}` : ''}`, ...tick.slice(0, 3).map((t) => `• ${t}`), `Your move: ${r.move}`, '— from GURU'].join('\n')

  return (
    <Screen
      title={p.name}
      back={{ href: '#/people', label: 'People' }}
      action={
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
          Edit
        </button>
      }
      scrollKey={p.id}
    >
      <div className="page">
        <div className="rowflex mt16" style={{ gap: 16 }}>
          <span className="mono lg" aria-hidden="true">
            {initials(p.name)}
          </span>
          <div className="grow">
            <h2 className="h1">{p.name}</h2>
            <div className="meta mt8">
              {ROLE_LABEL[p.role]}
              {p.title ? ` · ${p.title}` : ''}
              {p.org ? `${p.title ? ', ' : ' · '}${p.org}` : ''} · {CIRCLE_LABEL[p.circle]}
            </div>
            <div className="chips mt8">
              {isGoingCold(p, now) && <span className="tag">Going Cold</span>}
              {bday !== null && bday <= 14 && <span className="tag solid">Birthday {birthdayWhen(bday)}</span>}
            </div>
          </div>
        </div>
        <div className="btnrow mt16">
          {theirChart && me && (
            <button type="button" className="btn btn-outline btn-sm" aria-pressed={twoChart} onClick={() => setTwoChart((x) => !x)}>
              {twoChart ? 'Close two-chart view' : 'Open two-chart view'}
            </button>
          )}
          <button type="button" className="btn btn-sm" onClick={() => void sendChat(workplace ? `How do I work with ${first}?` : `How do I get on with ${first}?`, { navigate: true })}>
            Ask GURU about {first}
          </button>
        </div>
        {twoChart && theirChart && me && (
          <div className="mt16">
            <Wheel chart={me} outer={theirChart} label={`Your chart inside, ${first}'s outside`} />
            <p className="meta mt8">Your planets are inside. {first}’s are on the outer ring, in italics.</p>
          </div>
        )}
        <div className="cols">
          <div className="stack-l mt24">
            <Card title="What GURU knows" sub="And how sure it is">
              {personFacts(p).map((f) => (
                <FactRow key={f.label} fact={f} />
              ))}
              {p.birthSource && <p className="meta mt8">Birthday source: {p.birthSource}</p>}
            </Card>
            <Card title={`How ${first} ticks`} sub="From your notes and their chart">
              <ul className="small">
                {tick.map((t) => (
                  <li className="fact" key={t}>
                    {t}
                  </li>
                ))}
              </ul>
            </Card>
            <Card title={workplace ? 'How you work together' : 'How you get on'} sub={r.lensLabel}>
              <p className="small">{r.lensNote}</p>
              {r.sections.map((s) => (
                <div className="mt12" key={s.title}>
                  <div className="eyebrow">{s.title}</div>
                  <p className="small mt8">{s.text}</p>
                </div>
              ))}
              {r.score !== undefined && !workplace && (
                <div className="scorebar mt12" aria-label={`Fit ${r.score} out of 100`}>
                  <span className="meta">Fit</span>
                  <div className="bar">
                    <i style={{ width: `${r.score}%` }} />
                  </div>
                  <span className="meta num">{r.score}</span>
                </div>
              )}
              <div className="sep" />
              <div className="eyebrow">Do</div>
              <p className="lead mt8">{r.move}</p>
              <div className="mt12 rowflex between wrap">
                <span className="meta">How sure</span>
                <Badge tier={r.tier} />
              </div>
            </Card>
          </div>
          <div className="stack-l mt24">
            <Card title="Your notes" sub="Only you can see these">
              <div className="field">
                <label htmlFor="note">New note</label>
                <textarea id="note" className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder={`What happened with ${first}?`} />
              </div>
              <button
                type="button"
                className="btn btn-block"
                onClick={() => {
                  if (!note.trim()) return
                  const saved = addNote(p.id, note)
                  if (!saved.ok) return toast(saved.message)
                  setNote('')
                  toast('Note saved.')
                }}
              >
                Save note
              </button>
              {[...p.notes].reverse().map((n) => (
                <div className="note" key={n.id}>
                  <div className="kind num">{fullDate(n.at.slice(0, 10))}</div>
                  <p className="mt8">{n.text}</p>
                </div>
              ))}
            </Card>
            <Card title="Meetings">
              <div className="fact">
                <div>
                  <div className="k">Next</div>
                  <div className="v">{upcoming ? `${upcoming.title} · ${relativeDay(new Date(upcoming.start), now)} ${hhmm(new Date(upcoming.start))}` : 'Nothing booked'}</div>
                </div>
              </div>
              <div className="fact">
                <div>
                  <div className="k">Last spoke</div>
                  <div className="v">{since === null ? 'Not logged yet' : since === 0 ? 'Today' : since === 1 ? 'Yesterday' : `${since} days ago`}</div>
                </div>
              </div>
              <button type="button" className="btn btn-outline btn-block mt12" onClick={() => markContacted(p.id)}>
                We spoke today
              </button>
            </Card>
            <Card title="Share" sub="Nothing is sent unless you choose to">
              <div className="stack">
                <button
                  type="button"
                  className="btn btn-outline btn-block"
                  onClick={() => void shareText('Try GURU', `I use GURU to plan my day and my people. Join the beta: ${appLink} (ask me for the invite code).`)}
                >
                  <Icon.share />
                  Share Invite
                </button>
                <button type="button" className="btn btn-outline btn-block" onClick={() => void shareText(`${p.name} · GURU`, card)}>
                  <Icon.share />
                  Share Profile Card
                </button>
              </div>
            </Card>
            {bday !== null && (
              <p className="meta">
                Next birthday {shortDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + bday))} ({birthdayWhen(bday)}).
              </p>
            )}
          </div>
        </div>
        <div style={{ height: 24 }} />
      </div>
      {editing && <EditPersonSheet p={p} onClose={() => setEditing(false)} />}
    </Screen>
  )
}

function EditPersonSheet({ p, onClose }: { p: Person; onClose: () => void }) {
  const [opened] = useState(() => p)
  const [openedForm] = useState(() => ({
    name: p.name,
    role: p.role,
    pronoun: (p.pronoun ?? '') as Pronoun | '',
    circle: p.circle,
    title: p.title ?? '',
    org: p.org ?? '',
    manual: p.manual.join('\n'),
  }))
  const [form, setForm] = useState(openedForm)
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })
  return (
    <Sheet title={`Edit ${p.name.split(' ')[0]}`} onClose={onClose}>
      <div className="field">
        <label htmlFor="e-name">Name</label>
        <input id="e-name" className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor="e-role">Who are they to you?</label>
        <select id="e-role" className="select input" value={form.role} onChange={(e) => set({ role: e.target.value as Role })}>
          {[...WORK_ROLES, ...PERSONAL_ROLES].map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="e-pron">Pronoun</label>
        <select id="e-pron" className="select input" value={form.pronoun} onChange={(e) => set({ pronoun: e.target.value as Pronoun | '' })}>
          <option value="">Not set: GURU says “they” and “their”</option>
          <option value="she">She / her</option>
          <option value="he">He / him</option>
          <option value="they">They / them</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="e-circle">How close</label>
        <select id="e-circle" className="select input" value={form.circle} onChange={(e) => set({ circle: e.target.value as Circle })}>
          {(Object.keys(CIRCLE_LABEL) as Circle[]).map((c) => (
            <option key={c} value={c}>
              {CIRCLE_LABEL[c]}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="e-title">Job title</label>
        <input id="e-title" className="input" value={form.title} onChange={(e) => set({ title: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor="e-org">Company</label>
        <input id="e-org" className="input" value={form.org} onChange={(e) => set({ org: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor="e-manual">How they tick, in your words</label>
        <textarea id="e-manual" className="textarea" value={form.manual} onChange={(e) => set({ manual: e.target.value })} placeholder="One line each" />
        <div className="hint">One line each. These show first.</div>
      </div>
      <button
        type="button"
        className="btn btn-block"
        onClick={() => {
          if (!form.name.trim()) return
          const dirty = formPatch(openedForm, form)
          const edited = { ...opened }
          if ('name' in dirty) edited.name = form.name.trim()
          if ('role' in dirty) edited.role = form.role
          if ('pronoun' in dirty) edited.pronoun = form.pronoun || undefined
          if ('circle' in dirty) edited.circle = form.circle
          if ('title' in dirty) edited.title = form.title.trim() || undefined
          if ('org' in dirty) edited.org = form.org.trim() || undefined
          if ('manual' in dirty) edited.manual = form.manual.split('\n').map(x => x.trim()).filter(Boolean)
          const saved = savePerson(edited, opened)
          if (!saved.ok) return toast(saved.message)
          onClose()
        }}
      >
        Save
      </button>
      <button
        type="button"
        className="btn btn-outline btn-block"
        onClick={() => {
          if (!confirm(`Remove ${p.name} and their notes from GURU?`)) return
          const saved = deletePerson(p.id)
          if (!saved.ok) return toast(saved.message)
          onClose()
          go('#/people')
        }}
      >
        Remove person
      </button>
    </Sheet>
  )
}
