import { useState } from 'react'
import { Button, DraftNote, Field, Icon, PersonMark, Sheet, TextArea } from '../../parts'
import type { Note, Person } from '../../types'
import { addNote, deleteNote, updateNote } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useApp } from '../../state/store'
import { formatOf } from '../../lib/format'
import { useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { focusMissing } from '../../lib/focus'
import { Gone, PersonChoice, inDialog, markOf } from './support'

function Editor({ first, note, close }: { first: Person | undefined; note: Note | undefined; close(): void }) {
  const data = useApp(), now = useNow()
  const [pid, setPid] = useState(first?.id ?? null), person = data.people.find(p => p.id === pid)
  const [text, setText, clear, left] = useDraft(note ? `note:${pid}:${note.id}` : `note:${pid ?? 'none'}`, note?.text ?? '')
  const [tried, setTried] = useState(false)
  const empty = !text.trim()
  const day = (at: Date) => formatOf(data.settings).day(at, { weekday: true, year: at.getFullYear() !== now.getFullYear() })

  function save() {
    setTried(true)
    if (!person) return focusMissing(inDialog(), 'button')
    if (empty) return focusMissing(inDialog(), 'textarea')
    if (note && text === note.text) { clear(); close(); return }
    const result = note ? updateNote(person.id, note.id, { text }) : addNote(person.id, text)
    if (!tell(result, 'Note saved.')) return
    clear(); close()
  }
  const remove = () => { if (person && note && tell(deleteNote(person.id, note.id), 'Note deleted.')) { clear(); close() } }

  return <Sheet title="A note" onClose={close} foot={<>
    <Button wide onClick={save}>Save</Button>
    {note && <button type="button" className="g-link g-del" onClick={remove}><Icon name="trash" small />Delete</button>}
  </>}>
    {left && <DraftNote onStartOver={() => { clear(); setTried(false) }} />}
    {!person ? <>
      <PersonChoice label="Who is it about?" value={pid} onChange={setPid} />
      {tried && <p className="g-error"><Icon name="info" small />Choose who this note is about.</p>}
    </> : <>
      <div className="g-who"><PersonMark face={markOf(person)} /><div><p><b>{person.name}</b></p><p className="g-sub">{day(note ? new Date(note.at) : now)}</p></div></div>
      <Field label="Note" error={tried && empty ? 'Write the note first.' : null}><TextArea voice rows={6} value={text} onChange={e => setText(e.target.value)} /></Field>
    </>}
  </Sheet>
}

/** `note:<id>` edits a saved note, without an id a new one is written for `with`. */
export default function NoteSheet({ id, values, close }: SheetProps) {
  const data = useApp()
  const hit = id ? data.people.flatMap(p => p.notes.filter(n => n.id === id).map(n => ({ p, n })))[0] : undefined
  if (id && !hit) return <Gone title="A note" text="This note is no longer here." close={close} />
  return <Editor key={id ?? 'new'} first={hit?.p ?? data.people.find(p => p.id === values.with)} note={hit?.n} close={close} />
}
