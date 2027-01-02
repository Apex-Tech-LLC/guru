import { useState } from 'react'
import { Button, Icon, IconButton, Row, SwitchRow } from '../../parts'
import { saveDraft } from '../../ask/chat'
import { draftState, showAgain } from '../../ask/cards'
import { addTo } from '../../lib/addTo'
import { formatOf } from '../../lib/format'
import { openSheet } from '../../lib/sheet'
import { readNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import { getData } from '../../state/store'
import type { AppData, ChatCard, Draft } from '../../types'
import { SAVED_WORDS, againLabel, calendarItem, canAddTo, draftLine, savedAs } from './cardText'

type DraftCardData = Extract<ChatCard, { type: 'draft' }>

/** The words of a draft, as far as it has any: a birthday says everything in its small line. */
const wordsOf = (draft: Draft): string | null => draft.kind === 'birthday' ? null : draft.kind === 'note' || draft.kind === 'follow-up' ? draft.text : draft.title

/** "Change" opens the sheet of the kind with the place of the card, never with its words. */
function change(draft: Draft, card: string): void {
  switch (draft.kind) {
    case 'birthday': return openSheet('person', draft.personId, { field: 'birthday', card })
    case 'follow-up': return openSheet('follow-up', null, { card })
    default: return openSheet(draft.kind, null, { card })
  }
}

function Saved({ card, data, now }: { card: DraftCardData; data: AppData; now: Date }) {
  const saved = savedAs(card.draft, card.savedId, data, now)
  if (!saved) return null
  const later = () => {
    const item = calendarItem(card.draft, card.savedId ?? '', getData(), readNow())
    if (item) addTo(item)
  }
  const calendar = calendarItem(card.draft, card.savedId ?? '', data, now)
  const to = saved.open, open = 'href' in to ? { href: to.href } : { onClick: () => openSheet(to.sheet, to.id, to.values) }
  return <div className="g-card g-acard"><div className="g-rows">
    <Row lead={<span className="g-start-i"><Icon name="check" /></span>} title={saved.title} sub={saved.sub} {...open}
      action={calendar ? <IconButton icon="add" label="Add to calendar" onClick={later} /> : undefined} />
  </div></div>
}

/** What GURU proposes to write down. Nothing is saved before "Save". */
export default function DraftCard({ card, cardRef, data, now }: { card: DraftCardData; cardRef: string; data: AppData; now: Date }) {
  const [problem, setProblem] = useState('')
  const state = draftState(data, card), draft = card.draft
  if (state === 'changed') return <p className="g-sub">Changed below.</p>
  if (state === 'dropped') return <p className="g-sub">Not saved.</p>
  if (state === 'saved') return <Saved card={card} data={data} now={now} />

  const f = formatOf(data.settings), words = wordsOf(draft)
  // The calendar entry is made from the record that was just saved, in the same tap: nothing waits, so the window may open.
  const save = (toCalendar: boolean) => {
    const result = saveDraft(cardRef)
    if (!result.ok) { setProblem(result.message); return }
    setProblem('')
    tell(result, SAVED_WORDS[draft.kind])
    const item = toCalendar ? calendarItem(draft, result.value, getData(), readNow()) : null
    if (item) addTo(item)
  }
  return <div className="g-card g-draft">
    {words ? <><p className="g-sub">{draftLine(draft, data, now)}</p><p className="g-voice">{words}</p></> : <p className="g-voice">{draftLine(draft, data, now)}</p>}
    {draft.kind === 'meeting' && draft.place && <p className="g-sub">{draft.place}</p>}
    {draft.kind === 'note' && draft.again && <div className="g-rows"><SwitchRow title={againLabel(draft.again.date, f)} on={draft.again.on} onChange={on => showAgain(cardRef, on)} /></div>}
    <div className="g-btns">
      <Button size="s" onClick={() => save(false)}>Save</Button>
      <Button kind="quiet" size="s" onClick={() => change(draft, cardRef)}>Change</Button>
      {canAddTo(draft, now) && <IconButton icon="add" label="Add to calendar" onClick={() => save(true)} />}
    </div>
    {problem && <p className="g-error" role="alert">{problem}</p>}
  </div>
}
