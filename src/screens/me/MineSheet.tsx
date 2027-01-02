import { useRef } from 'react'
import { Button, Fold, Rows, Section, Sheet } from '../../parts'
import { mine } from '../../reading/todo'
import { useNow } from '../../lib/now'
import { openSheet, type SheetProps } from '../../lib/sheet'
import { useApp } from '../../state/store'
import ToDoItem from '../people/ToDoItem'

/** Everything you wrote down that is about nobody, and everything that is still to do, a person's too. */
export default function MineSheet({ close }: SheetProps) {
  const data = useApp(), now = useNow()
  // What is ticked here stays in its place until the sheet closes.
  const kept = useRef(new Set<string>())
  const view = mine(data, now, kept.current)
  for (const row of view.open) kept.current.add(row.id)
  const nothing = !view.open.length && !view.notes.length
  return <Sheet title="Notes and reminders" onClose={close} foot={<div className="g-btns is-fill">
    <Button kind="quiet" onClick={() => openSheet('note', null, { from: 'mine' })}>Add a note</Button>
    <Button onClick={() => openSheet('follow-up', null, { from: 'mine' })}>Add a reminder</Button>
  </div>}>
    {nothing && !view.done.length ? <>
      <p className="g-voice">Nothing here yet.</p>
      <p className="g-sub">Write down what you want to keep, or tell Ask: “Remind me to call the bank tomorrow”.</p>
    </> : <>
      {nothing && <p className="g-voice">Nothing is open.</p>}
      {view.open.length > 0 && <Section title="To do" first><Rows>{view.open.map(row => <ToDoItem key={row.id} row={row} from="mine" />)}</Rows></Section>}
      {view.notes.length > 0 && <Section title="Notes">
        <div className="g-rows">{view.notes.map(n => <button type="button" className="g-notes" key={n.id} onClick={() => openSheet('note', n.id, { from: 'mine' })}>
          <span className="g-note-text">{n.text}</span><span className="g-sub">{n.when}</span></button>)}</div>
        <p className="g-sub g-foot">Notes about people stand on their page.</p>
      </Section>}
      {view.done.length > 0 && <Fold title="Done"><Rows>{view.done.map(row => <ToDoItem key={row.id} row={row} from="mine" />)}</Rows></Fold>}
    </>}
  </Sheet>
}
