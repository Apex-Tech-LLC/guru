import { useEffect, useRef, useState } from 'react'
import { Button, DraftNote, Field, Form, Group, Icon, Row, Rows, Segmented, Sheet, TextInput } from '../../parts'
import { addressProblem } from '../../ask/service'
import type { KeyProblem } from '../../services/aiProvider'
import { focusMissing } from '../../lib/focus'
import { deviceWord } from '../../lib/device'
import type { SheetProps } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { updateSettings } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useApp } from '../../state/store'
import type { AiSettings } from '../../types'
import { serviceName } from './say'

type Choice = 'google' | 'openai' | 'other'
/** What the form shows, and nothing else: the key is never part of a draft, because drafts go into backups. */
interface Shape { choice: Choice; baseUrl: string; model: string }
const FRESH: Shape = { choice: 'google', baseUrl: '', model: '' }

const NAME: Record<Choice, string> = { google: 'Google', openai: 'OpenAI', other: 'Your AI service' }
const GET: Record<Exclude<Choice, 'other'>, string> = { google: 'https://aistudio.google.com/apikey', openai: 'https://platform.openai.com/api-keys' }
const SENDS = 'GURU sends your question, your last messages, what it knows about that day, and your notes about the people in it.'
const FREE_KEY = ' With a free key, Google may use that to improve its products.'

const choiceOf = (ai: AiSettings): Choice => ai.kind === 'gemini' ? 'google' : ai.baseUrl ? 'other' : 'openai'
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** What is wrong with a key that was checked, in the words of the field. */
function problemWords(why: KeyProblem, choice: Choice): string {
  const name = NAME[choice]
  switch (why) {
    case 'key': return `${name} does not know this key. Copy it again, all of it.`
    case 'offline': return 'You are offline. Try again when you have internet.'
    case 'down': return `${name} did not answer. Try again in a minute.`
    case 'model': return 'Your AI service does not know this model. Check the name and the address.'
    case 'none': return `${name} knows this key, but none of its models answers to it yet.`
  }
}

function Works({ ai, close, another }: { ai: AiSettings; close(): void; another(): void }) {
  const choice = choiceOf(ai), who = choice === 'other' ? 'Your AI service works' : `Your ${NAME[choice]} key works`
  const off = () => { const result = updateSettings({ ai: undefined }); if (result.ok) close(); tell(result, 'AI answers are off.') }
  return <Sheet title="AI answers" onClose={close} foot={<><Button wide onClick={close}>Done</Button><button type="button" className="g-link g-del" onClick={off}>Turn off AI answers</button></>}>
    <p>{capital(serviceName(ai))} answers in Ask when you are online. Without internet GURU answers by itself.</p>
    <div className="g-foot"><Rows>
      <Row lead={<span className="g-start-i"><Icon name="check" /></span>} title={who} sub={ai.key ? `It ends in ${ai.key.slice(-4)}` : undefined} />
      <Row title="Use another key" end={<Icon name="right" small className="g-chev" />} onClick={another} />
    </Rows></div>
    <p className="g-sub g-foot">{SENDS}{choice === 'google' ? FREE_KEY : ''}</p>
  </Sheet>
}

function Setup({ close }: { close(): void }) {
  const [draft, set, clear, left] = useDraft<Shape>('ai', FRESH)
  const [key, setKey] = useState(''), [problem, setProblem] = useState<{ field: 'key' | 'baseUrl' | 'model'; text: string } | null>(null), [busy, setBusy] = useState(false)
  const checking = useRef<AbortController | null>(null)
  // Closing the sheet stops the check, and nothing is saved then.
  useEffect(() => () => checking.current?.abort(), [])
  const other = draft.choice === 'other'
  const fail = (field: NonNullable<typeof problem>['field'], text: string) => { setProblem({ field, text }); queueMicrotask(() => focusMissing(document.querySelector('[role="dialog"]'))) }

  async function save() {
    if (busy) return
    const address = draft.baseUrl.trim(), model = draft.model.trim(), secret = key.trim()
    if (other) {
      const wrong = addressProblem(address)
      if (wrong) return fail('baseUrl', wrong)
      if (!model) return fail('model', 'Write the name of the model.')
    } else if (!secret) return fail('key', 'Paste your key.')
    setProblem(null); setBusy(true)
    const controller = new AbortController()
    checking.current = controller
    try {
      const { checkKey } = await import('../../services/aiProvider')
      const next: AiSettings = { kind: draft.choice === 'google' ? 'gemini' : 'openai', key: secret, model: other ? model : '', ...(other ? { baseUrl: address.replace(/\/+$/, '') } : {}) }
      const result = await checkKey(next, controller.signal)
      if (controller.signal.aborted) return
      if (!result.ok) { setBusy(false); fail(!other ? 'key' : result.why === 'key' ? 'key' : result.why === 'model' ? 'model' : 'baseUrl', problemWords(result.why, draft.choice)); return }
      const saved = updateSettings({ ai: { ...next, model: result.model, baseUrl: next.baseUrl } })
      setBusy(false)
      if (!saved.ok) { tell(saved, ''); return }
      clear(); setKey('')
      close()
      tell(saved, `${capital(serviceName(next))} answers now.`)
    } catch {
      if (!controller.signal.aborted) { setBusy(false); fail('key', problemWords('down', draft.choice)) }
    }
  }
  const sends = SENDS + (draft.choice === 'google' ? FREE_KEY : '')
  return <Sheet title="AI answers" onClose={close} foot={<Button wide busy={busy} onClick={() => void save()}>{busy ? 'Checking' : 'Check and save'}</Button>}>
    <p>Ask works without it. With your own key, an AI service can answer what GURU cannot.</p>
    {left && <DraftNote onStartOver={() => { clear(); setKey(''); setProblem(null) }} />}
    <Form onKeyDown={event => { if (event.key === 'Enter' && (event.target as HTMLElement).tagName === 'INPUT') { event.preventDefault(); void save() } }}>
        <Group label="Which service?">
          <Segmented label="Service" value={draft.choice} onChange={value => { set({ ...draft, choice: value as Choice }); setProblem(null) }}
            options={[{ value: 'google', label: 'Google' }, { value: 'openai', label: 'OpenAI' }, { value: 'other', label: 'Other' }]} />
        </Group>
        {other && <>
          <Field label="Web address" hint="The one that ends in /v1" error={problem?.field === 'baseUrl' ? problem.text : null}>
            <TextInput value={draft.baseUrl} inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="https://" onChange={event => set({ ...draft, baseUrl: event.target.value })} />
          </Field>
          <Field label="Name of the model" error={problem?.field === 'model' ? problem.text : null}>
            <TextInput value={draft.model} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={event => set({ ...draft, model: event.target.value })} />
          </Field>
        </>}
        <Field label="Your key" hint={`It stays on this ${deviceWord()} and is never part of a backup.`} error={problem?.field === 'key' ? problem.text : null}>
          <TextInput type="password" value={key} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Paste it here" onChange={event => { setKey(event.target.value); setProblem(null) }} />
        </Field>
    </Form>
    {!other && <a className="g-link" href={GET[draft.choice as Exclude<Choice, 'other'>]} target="_blank" rel="noopener noreferrer">Get a key from {NAME[draft.choice]}<Icon name="web" small /></a>}
    <p className="g-sub g-foot">{sends}</p>
  </Sheet>
}

export default function AiSheet({ close }: SheetProps) {
  const ai = useApp().settings.ai, [another, setAnother] = useState(false)
  return ai && !another ? <Works ai={ai} close={close} another={() => setAnother(true)} /> : <Setup close={close} />
}
