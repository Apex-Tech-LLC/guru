import { useState } from 'react'
import { Icon } from '../components/Icons'
import { PlaceField } from '../components/PlaceField'
import { Screen } from '../components/Screen'
import { Badge, Empty, FactRow, Radio, Sheet } from '../components/ui'
import type { Circle, Person, Place, Pronoun, Role } from '../types'
import { uid } from '../engine/dates'
import { PERSONAL_ROLES, ROLE_LABEL, WORK_ROLES } from '../engine/framing'
import { CIRCLE_LABEL, birthdayWhen, daysToBirthday, groupPeople, hasUpcomingBirthday, initials, isGoingCold } from '../engine/people'
import { personSigns } from '../engine/synastry'
import { SOURCE_LABEL, verifyMatch, type SourceKind } from '../engine/verify'
import { useRoute } from '../router'
import { go, loadSample, addPerson } from '../state/actions'
import { useApp } from '../state/store'

export function People() {
  const data = useApp()
  const route = useRoute()
  const [adding, setAdding] = useState(route.query.get('add') === '1')
  const groups = groupPeople(data.people)
  const now = new Date()
  return (
    <Screen
      title="People"
      action={
        <button type="button" className="btn btn-sm" onClick={() => setAdding(true)}>
          <Icon.plus />
          Add Person
        </button>
      }
    >
      <div className="page">
        {data.people.length === 0 && (
          <div className="mt24">
            <Empty title="No one here yet">Add the people you work and live with. GURU tells you how each one ticks.</Empty>
            <div className="stack mt16">
              <button type="button" className="btn btn-block" onClick={() => setAdding(true)}>
                <Icon.plus />
                Add Person
              </button>
              <button type="button" className="btn btn-outline btn-block" onClick={loadSample}>
                Use the sample circle
              </button>
            </div>
          </div>
        )}
        {(Object.keys(groups) as Circle[]).map((c) =>
          groups[c].length ? (
            <section className="mt24" key={c}>
              <div className="rowflex between">
                <h2 className="h2">{CIRCLE_LABEL[c]}</h2>
                <span className="meta num">{groups[c].length}</span>
              </div>
              <div className="list mt8">
                {groups[c].map((p) => {
                  const cold = isGoingCold(p, now)
                  const bday = hasUpcomingBirthday(p, now)
                  const n = daysToBirthday(p, now)
                  return (
                    <a className="item" href={`#/people/${encodeURIComponent(p.id)}`} key={p.id}>
                      <span className="mono" aria-hidden="true">
                        {initials(p.name)}
                      </span>
                      <span className="grow">
                        <span className="nm" style={{ display: 'block' }}>
                          {p.name}
                        </span>
                        <span className="meta" style={{ display: 'block' }}>
                          {ROLE_LABEL[p.role]}
                          {p.org ? ` · ${p.org}` : ''}
                        </span>
                        {(cold || bday) && (
                          <span className="chips mt8" style={{ display: 'flex' }}>
                            {cold && <span className="tag">Going Cold</span>}
                            {bday && n !== null && <span className="tag solid">Upcoming Birthday · {birthdayWhen(n)}</span>}
                          </span>
                        )}
                      </span>
                      <span className="chev" aria-hidden="true"><Icon.chev /></span>
                    </a>
                  )
                })}
              </div>
            </section>
          ) : null,
        )}
        <div style={{ height: 24 }} />
      </div>
      {adding && (
        <AddPersonSheet
          onClose={() => {
            setAdding(false)
            if (route.query.get('add')) history.replaceState(null, '', '#/people')
          }}
        />
      )}
    </Screen>
  )
}

/** Add Person, with the fixed-rule Verify Match before saving. */
export function AddPersonSheet({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('coworker')
  const [pronoun, setPronoun] = useState<Pronoun | ''>('')
  const [circle, setCircle] = useState<Circle>('active')
  const [org, setOrg] = useState('')
  const [yearKnown, setYearKnown] = useState(true)
  const [date, setDate] = useState('')
  const [md, setMd] = useState('')
  const [time, setTime] = useState('')
  const [place, setPlace] = useState<Place | undefined>()
  const [source, setSource] = useState<SourceKind>('self')
  const [step, setStep] = useState<'form' | 'verify'>('form')
  const [err, setErr] = useState('')

  const monthDay = !yearKnown && /^\d{2}-\d{2}$/.test(md) ? md : undefined
  const result = verifyMatch({ name, role, date: yearKnown ? date || undefined : undefined, monthDay, time: time || undefined, place, source })

  function check() {
    if (!name.trim()) return setErr('Add a name first.')
    setErr('')
    setStep('verify')
  }

  function save() {
    const hasDate = yearKnown ? !!date && result.dateTier !== 'not_public' : !!monthDay
    const p: Person = {
      followUps: [],
      id: uid('person'),
      name: name.trim(),
      role,
      pronoun: pronoun || undefined,
      circle,
      org: org.trim() || undefined,
      birth: hasDate
        ? {
            date: yearKnown ? date : undefined,
            monthDay: yearKnown ? undefined : monthDay,
            dateTier: result.dateTier,
            time: time || undefined,
            timeTier: result.timeTier,
            place,
            placeTier: result.placeTier,
          }
        : undefined,
      birthSource: SOURCE_LABEL[source],
      notes: [],
      manual: [],
      createdAt: new Date().toISOString(),
      lastContact: new Date().toISOString(),
    }
    const saved = addPerson(p)
    if (!saved.ok) return
    onClose()
    go(`#/people/${encodeURIComponent(p.id)}`)
  }

  return (
    <Sheet title={step === 'form' ? 'Add Person' : 'Verify Match'} onClose={onClose}>
      {step === 'form' ? (
        <>
          <div className="field">
            <label htmlFor="p-name">Name</label>
            <input id="p-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
          </div>
          <div className="field">
            <label htmlFor="p-role">Who are they to you?</label>
            <select id="p-role" className="select input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <optgroup label="Work">
                {WORK_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Personal">
                {PERSONAL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </optgroup>
            </select>
            {WORK_ROLES.includes(role) && <div className="hint">Work people get work advice only.</div>}
          </div>
          <div className="field">
            <label htmlFor="p-pron">Pronoun (optional)</label>
            <select id="p-pron" className="select input" value={pronoun} onChange={(e) => setPronoun(e.target.value as Pronoun | '')}>
              <option value="">Not set: GURU says “they” and “their”</option>
              <option value="she">She / her</option>
              <option value="he">He / him</option>
              <option value="they">They / them</option>
            </select>
            <div className="hint">GURU never guesses from a name.</div>
          </div>
          <div className="field">
            <label htmlFor="p-circle">How close</label>
            <select id="p-circle" className="select input" value={circle} onChange={(e) => setCircle(e.target.value as Circle)}>
              {(Object.keys(CIRCLE_LABEL) as Circle[]).map((c) => (
                <option key={c} value={c}>
                  {CIRCLE_LABEL[c]}
                </option>
              ))}
            </select>
          </div>
          {WORK_ROLES.includes(role) && (
            <div className="field">
              <label htmlFor="p-org">Company (optional)</label>
              <input id="p-org" className="input" value={org} onChange={(e) => setOrg(e.target.value)} />
            </div>
          )}
          <div className="field">
            <span className="label">Birthday</span>
            <div role="radiogroup" aria-label="Birthday detail">
              <Radio label="I know the full date" checked={yearKnown} onSelect={() => setYearKnown(true)} />
              <Radio label="Only the month and day" checked={!yearKnown} onSelect={() => setYearKnown(false)} />
            </div>
          </div>
          {yearKnown ? (
            <div className="field">
              <label htmlFor="p-date">Birth date (optional)</label>
              <input id="p-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          ) : (
            <div className="field">
              <label htmlFor="p-md">Month and day</label>
              <input id="p-md" className="input" placeholder="MM-DD, for example 03-14" inputMode="numeric" value={md} onChange={(e) => setMd(e.target.value)} />
            </div>
          )}
          <div className="field">
            <label htmlFor="p-time">Birth time (optional)</label>
            <input id="p-time" className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <PlaceField label="Birth city (optional)" value={place} onChange={setPlace} />
          <div className="field">
            <label htmlFor="p-src">Where did the birthday come from?</label>
            <select id="p-src" className="select input" value={source} onChange={(e) => setSource(e.target.value as SourceKind)}>
              {(Object.keys(SOURCE_LABEL) as SourceKind[]).map((s) => (
                <option key={s} value={s}>
                  {SOURCE_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          {err && (
            <div className="alert warn" role="alert">
              <p>{err}</p>
            </div>
          )}
          <button type="button" className="btn btn-block" onClick={check}>
            Verify Match
          </button>
        </>
      ) : (
        <VerifyView result={result} name={name} onBack={() => setStep('form')} onSave={save} />
      )}
    </Sheet>
  )
}

export function VerifyView({
  result,
  name,
  onBack,
  onSave,
}: {
  result: ReturnType<typeof verifyMatch>
  name: string
  onBack?: () => void
  onSave?: () => void
}) {
  return (
    <div className="stack-l">
      <div className={`alert${result.verdict === 'match' ? '' : ' warn'}`}>
        <div className="at">{result.title}</div>
        <p>
          {result.verdict === 'match'
            ? `GURU checked the details for ${name.trim() || 'this person'} against its fixed rules.`
            : 'GURU checked the details against its fixed rules and found something to look at.'}
        </p>
      </div>
      <div>
        {result.facts.map((f) => (
          <FactRow key={f.label} fact={f} />
        ))}
      </div>
      {result.issues.length > 0 && (
        <ul className="small">
          {result.issues.map((i) => (
            <li className="fact" key={i}>
              {i}
            </li>
          ))}
        </ul>
      )}
      <p className="meta">Each fact is marked Verified, Estimated or Not Public, so you always know how sure GURU is.</p>
      {onSave && (
        <button type="button" className="btn btn-block" onClick={onSave}>
          {result.verdict === 'not-enough' ? 'Save without a birthday' : 'Save person'}
        </button>
      )}
      {onBack && (
        <button type="button" className="btn btn-outline btn-block" onClick={onBack}>
          Change details
        </button>
      )}
    </div>
  )
}

export function PersonBadge({ p }: { p: Person }) {
  return <Badge tier={personSigns(p).sun?.tier ?? 'not_public'} />
}
