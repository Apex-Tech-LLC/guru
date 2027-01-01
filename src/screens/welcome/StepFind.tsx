import { useEffect, useRef, useState } from 'react'
import { Button, DraftNote, Field, Fold, Form, LinkButton, Select, StepPage, TextInput, Wave } from '../../parts'
import { answer, applyMilestones, createDiscovery, nextQuestion, undo, type DiscoveryState, type Milestone } from '../../engine/discovery'
import { useApp } from '../../state/store'
import { dropDraft, useDraft } from '../../state/drafts'
import { formPatch, updateProfile } from '../../state/actions'
import { tell } from '../../lib/tell'
import { readNow } from '../../lib/now'
import { FIND_DRAFT, savedBirth, TIME_DRAFT, timeForm } from './birth'
import { discoveryReading } from './discoveryReading'
import { moveStep, StepLeaf, type StepProps } from './WelcomeParts'

const kinds: { value: Milestone['kind']; label: string }[] = [{ value: 'home', label: 'Home or a move' }, { value: 'work', label: 'Work' }, { value: 'partner', label: 'A relationship' }, { value: 'child', label: 'A child' }, { value: 'loss', label: 'A loss' }, { value: 'health', label: 'Health' }]
function LeftDay({ segments, text, ticks }: { segments: { from: number; to: number; kind: string }[]; text: string; ticks: string[] }) {
  return <figure className="g-left24" aria-label={text}><div className="g-24" aria-hidden="true">{segments.map((part, i) => <i key={i} data-k={part.kind} style={{ left: `${part.from / 14.4}%`, width: `${(part.to - part.from) / 14.4}%` }} />)}</div><div className="g-24-h" aria-hidden="true">{ticks.map((tick, i) => <span key={i}>{tick}</span>)}</div><figcaption>{text}</figcaption></figure>
}
export default function StepFind({ route, day, next }: StepProps) {
  const data = useApp(), birth = data.profile.sampleBirth ? undefined : data.profile.birth
  // An earlier guess stays until there is a new one, but it does not narrow the new search.
  const within = birth?.time && birth.timeTier === 'estimated' ? undefined : birth?.timeWindow
  const signature = JSON.stringify([birth?.date, birth?.place, birth?.zone, within])
  const [form, set, clear, left] = useDraft(`${FIND_DRAFT}/${signature}`, { state: null as DiscoveryState | null, done: false, years: Array.from({ length: 3 }, () => ({ year: '', kind: 'home' as Milestone['kind'] })) })
  const [error, setError] = useState(''), body = useRef<HTMLDivElement>(null), [reset, setReset] = useState(0)
  useEffect(() => {
    if (form.state || !birth?.place) return
    // Let the first page paint before the sweep blocks a slower phone.
    let live = true, timer: ReturnType<typeof setTimeout>
    const frame = requestAnimationFrame(() => { timer = setTimeout(() => {
      if (!live) return
      try { const state = createDiscovery(birth, within); set({ ...form, state, done: !nextQuestion(state) }) }
      catch { setError('GURU could not compare these times. You can use your birthday alone.') }
    }, 0) })
    return () => { live = false; cancelAnimationFrame(frame); clearTimeout(timer) }
  }, [signature, reset])
  const state = form.state, question = state && !form.done ? nextQuestion(state) : null
  const reading = state ? discoveryReading(state, data) : null
  const back = () => {
    if (!state?.answers.length) { moveStep(2, route.edit); return }
    set({ ...form, state: undo(state), done: false })
  }
  const save = (useTime: boolean) => {
    if (!birth) { moveStep(1, route.edit); return }
    const value = { ...timeForm(data.profile), knows: 'no' as const, part: '', time: null, found: undefined }
    const edited = { ...data.profile, birth: savedBirth(value, birth, useTime && reading?.best ? reading.best : undefined), discovery: useTime && reading ? { at: readNow().toISOString(), confidence: reading.confidence } : undefined }
    const result = updateProfile(formPatch(data.profile, edited))
    if (!result.ok) { tell(result, 'Birth details saved.'); return }
    clear(); dropDraft(`${TIME_DRAFT}/${birth.date}`); next()
  }
  const pick = (option: string) => {
    if (!state || !question) return
    const value = answer(state, question.id, option)
    set({ ...form, state: value, done: !nextQuestion(value) })
  }
  const milestones = () => {
    const years = form.years.filter(row => row.year.trim())
    if (years.some(row => !/^\d{4}$/.test(row.year) || Number(row.year) < Number(birth?.date.slice(0, 4)) || Number(row.year) > readNow().getFullYear())) {
      setError('Enter a year between your birth and this year.')
      body.current?.querySelector<HTMLInputElement>('input')?.focus(); return
    }
    if (state) set({ ...form, state: applyMilestones(state, years.map(row => ({ year: Number(row.year), kind: row.kind }))) })
    setError('')
  }
  const title = !birth?.place ? 'Choose your birth date and city first.' : error && !state ? error : question?.text ?? reading?.title ?? 'GURU is comparing the times.'
  const top = <StepLeaf date={birth?.date ?? null} step={2} edit={route.edit} back={back} hideDate={!!reading && !question} say={title} question={question ? `Question ${state!.answers.length + 1} of 7 at most` : !reading ? 'Find my time' : undefined} />
  const birthdayOnly = () => save(false)
  return <StepPage day={day} top={top} foot={question || !reading ? <LinkButton className="g-stop" onClick={birthdayOnly}>Stop here, use my birthday only</LinkButton> : <><Button size="l" wide onClick={() => save(reading.confidence !== 'open')}>{reading.confidence === 'open' ? 'Use my birthday only' : 'Use this time'}</Button><LinkButton className="g-stop" onClick={() => save(reading.confidence === 'open')}>{reading.confidence === 'open' ? 'Use this time' : 'Use my birthday only'}</LinkButton></>}>
    {left && <DraftNote onStartOver={() => { clear(); setReset(reset + 1) }} />}
    {!birth?.place ? <Button kind="quiet" onClick={() => moveStep(birth ? 2 : 1, route.edit)}>Enter my birth details</Button> : !reading ? <Wave /> : <>
      {question && <div className="g-picks">{question.options.map(option => <button key={option.id} type="button" className="g-pick1" aria-pressed="false" onClick={() => pick(option.id)}>{option.text}</button>)}<button type="button" className="g-pick1 is-both" onClick={() => pick('both')}>Both, or not sure</button></div>}
      <LeftDay ticks={reading.ticks} segments={reading.segments} text={question ? reading.remaining : reading.next} />
      {!question && <><section className="g-sec"><div className="g-sec-h"><h2 className="g-h">How sure is this?</h2></div><p className="g-voice is-s">{reading.confidenceText}</p><p className="g-sub g-foot">If you find your birth certificate later, change it in Me. Everything is worked out again.</p></section>
        <Fold title="Add years that changed something"><div ref={body}><form className="g-submit" onSubmit={event => { event.preventDefault(); milestones() }}><Form>{form.years.map((row, i) => <div key={i} className="g-two" role="group" aria-label={['First change', 'Second change', 'Third change'][i]}><Field label="Year"><TextInput inputMode="numeric" value={row.year} onChange={event => set({ ...form, years: form.years.map((item, j) => j === i ? { ...item, year: event.target.value } : item) })} /></Field><Field label="What changed"><Select value={row.kind} onChange={event => set({ ...form, years: form.years.map((item, j) => j === i ? { ...item, kind: event.target.value as Milestone['kind'] } : item) })}>{kinds.map(kind => <option key={kind.value} value={kind.value}>{kind.label}</option>)}</Select></Field></div>)}<Button type="submit" kind="quiet">Update the guess</Button></Form></form></div></Fold>
      </>}
    </>}{error && state && <p className="g-error">{error}</p>}
  </StepPage>
}
