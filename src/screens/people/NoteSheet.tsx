import { useState } from 'react'
import { Button, DraftNote, Field, Form, Icon, PersonMark, Rows, Sheet, SwitchRow, TextArea } from '../../parts'
import type { AppData, Note, Person } from '../../types'
import { parseIsoDate } from '../../engine/dates'
import { draftAt, settleDraft } from '../../ask/cards'
import { addNote, deleteNote, updateNote } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useApp } from '../../state/store'
import { formatOf } from '../../lib/format'
import { useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { focusMissing } from '../../lib/focus'
import { Gone, inDialog, markOf } from './support'
import { Whose, personOf, useLeave } from './own'

/** All the form shows, and nothing else: drafts are written into the saved backup. */
interface Draft { text: string; who: string | null; again: boolean }

/** What a card of the conversation proposes: the words, the person, and the day on which the note comes back. */
function startOf(data: AppData, note: Note | undefined, owner: Person | undefined, values: SheetProps['values']): { draft: Draft; date: string | null } {
  if (note) return { draft: { text: note.text, who: owner?.id ?? null, again: false }, date: null }
  const card = draftAt(data, values.card)
  if (card?.kind === 'note') return { draft: { text: card.text, who: personOf(data.people, card.personId), again: !!card.again?.on }, date: card.again?.date ?? null }
  return { draft: { text: '', who: personOf(data.people, values.with), again: false }, date: null }
}

function Editor({ note, owner, values, close }: { note: Note | undefined; owner: Person | undefined; values: SheetProps['values']; close(): void }) {
  const data = useApp(), now = useNow(), leave = useLeave(values.from, close), f = formatOf(data.settings)
  const [{ draft: first, date }] = useState(() => startOf(data, note, owner, values))
  const [key] = useState(() => note?.id ?? values.card ?? personOf(data.people, values.with) ?? 'new')
  const [draft, setDraft, clear, left] = useDraft<Draft>(`note:${key}`, first)
  const [tried, setTried] = useState(false)
  const who = note ? owner?.id ?? null : personOf(data.people, draft.who ?? undefined)
  const empty = !draft.text.trim()
  const day = (at: Date) => f.day(at, { weekday: true, year: at.getFullYear() !== now.getFullYear() })

  function save() {
    setTried(true)
    if (empty) return focusMissing(inDialog(), 'textarea')
    if (note && draft.text === note.text) { clear(); leave(); return }
    const result = note ? updateNote(who, note.id, { text: draft.text }) : addNote(who, draft.text, date && draft.again ? date : undefined)
    if (!tell(result, 'Note saved.')) return
    if (!note && result.ok) settleDraft(values.card, result.value as string)
    clear(); leave()
  }
  const remove = () => { if (note && tell(deleteNote(who, note.id), 'Note deleted.')) { clear(); leave() } }

  return <Sheet title="A note" onClose={leave} foot={<>
    <Button wide onClick={save}>Save</Button>
    {note && <button type="button" className="g-link g-del" onClick={remove}><Icon name="trash" small />Delete</button>}
  </>}>
    {left && <DraftNote onStartOver={() => { clear(); setTried(false) }} />}
    {note && owner && <div className="g-who"><PersonMark face={markOf(owner)} /><div><p><b>{owner.name}</b></p><p className="g-sub">{day(new Date(note.at))}</p></div></div>}
    {note && !owner && <p className="g-sub">{day(new Date(note.at))}</p>}
    <Form>
      <Field label="Note" error={tried && empty ? 'Write the note first.' : null}><TextArea voice rows={5} value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })} /></Field>
      {date && !note && <Rows><SwitchRow title={`Show it again on ${f.day(parseIsoDate(date), { year: parseIsoDate(date).getFullYear() !== now.getFullYear() })}`} on={draft.again} onChange={again => setDraft({ ...draft, again })} /></Rows>}
      {!note && <Whose label="Keep it with" none="My notes" value={who} onChange={id => setDraft({ ...draft, who: id })} />}
    </Form>
  </Sheet>
}

/** `note:<id>` edits a saved note, without an id a new one is written, for `with` when that is a person, from a card with `card`. */
export default function NoteSheet({ id, values, close }: SheetProps) {
  const data = useApp()
  const mine = id ? data.notes.find(n => n.id === id) : undefined
  const theirs = id && !mine ? data.people.flatMap(p => p.notes.filter(n => n.id === id).map(n => ({ p, n })))[0] : undefined
  if (id && !mine && !theirs) return <Gone title="A note" text="This note is no longer here." close={close} />
  return <Editor key={id ?? 'new'} note={mine ?? theirs?.n} owner={theirs?.p} values={values} close={close} />
}
