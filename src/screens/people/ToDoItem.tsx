import { Check } from '../../parts'
import type { ToDoRow } from '../../reading/todo'
import { openSheet } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { tickFollowUp } from '../../state/actions'

/** One reminder, yours or a person's, as every list shows it. A ticked one stays where it is. `from` is the sheet that a tap on the text has to lead back to. */
export default function ToDoItem({ row, from }: { row: Pick<ToDoRow, 'id' | 'personId' | 'text' | 'sub' | 'done'>; from?: 'mine' }) {
  return <div className={`g-row g-todo${row.done ? ' is-done' : ''}`}>
    <Check label={`Done: ${row.text}`} on={row.done} onChange={on => tell(tickFollowUp(row.personId, row.id, on), on ? 'Done.' : 'Brought back.')} />
    <button type="button" className="g-row-t g-todo-t" onClick={() => openSheet('follow-up', row.id, from ? { from } : {})}>
      <b className="g-note-text">{row.text}</b>{row.sub && <span>{row.sub}</span>}
    </button>
  </div>
}
