import { useMemo, useState } from 'react'
import { Button, DraftNote, Field, Form, Icon, LinkButton, PersonMark, Sheet, TextArea, toast } from '../../parts'
import type { Reach } from '../../reading/people'
import { reachFor, someoneToReach } from '../../reading/people'
import { isoDate } from '../../engine/dates'
import { callName } from '../../engine/names'
import { markContacted } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useApp } from '../../state/store'
import { cardAt } from '../../ask/cards'
import { deviceWord } from '../../lib/device'
import { readNow, useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { Gone, PersonChoice, inDialog } from './support'
import { canShare, copyAdvice, copyText, mailLink, nextRound, shareText, smsLink, startRound, type Round } from './ways'

/** A card of Ask that has words to send: the message starts with them, and "Try another" goes on to the usual ones. */
function Writer({ reach, card, close }: { reach: Reach; card?: string; close(): void }) {
  const data = useApp(), person = data.people.find(p => p.id === reach.id)
  const [words] = useState(() => { const found = cardAt(data, card); return found?.type === 'words' ? found.text : null })
  const [round, setRound, clear, left] = useDraft<Round>(words === null ? `reach:${reach.id}` : `reach:${card}`,
    words === null ? startRound(reach.messages) : { at: reach.messages.length, kept: words, text: words })
  if (!person) return <Gone title="Write a message" text="This person is no longer here." close={close} />
  const name = callName(data.people, person), text = round.text
  const sms = smsLink(person.phone, text), mail = mailLink(person.email, text)

  const copy = () => void copyText(text).then(ok => {
    if (ok) { toast('Copied.'); return }
    const area = inDialog()?.querySelector('textarea')
    area?.focus(); area?.select()
    toast(copyAdvice(deviceWord(), /Mac/.test(navigator.platform)))
  })
  // A follow-up that was due stays open until somebody ticks it, and the words say so.
  const due = person.followUps.filter(f => !f.doneAt && f.due && f.due < isoDate(readNow())).sort((a, b) => a.due!.localeCompare(b.due!))[0]
  const sent = () => {
    const result = markContacted(reach.id)
    if (!result.ok) { tell(result, ''); return }
    clear(); close()
    tell(result, `GURU counts from today again.${reach.reason === 'follow-up' && due ? ` “${due.text}” stays open until you tick it.` : ''}`)
  }
  return <Sheet title={`Write to ${name}`} onClose={close}
    foot={<><Button wide onClick={sent}>I sent it</Button><p className="g-sub g-mid">Then GURU counts from today again.</p></>}>
    {left && <DraftNote onStartOver={clear} />}
    <div className="g-who"><PersonMark face={reach} /><p>{reach.line}{reach.note && <> You wrote: “<span className="g-note-text">{reach.note}</span>”</>}</p></div>
    <Form><Field label="Message"><TextArea voice rows={4} value={text} onChange={e => setRound({ ...round, text: e.target.value })} /></Field></Form>
    <div className="g-btns is-between">
      <LinkButton icon="redo" onClick={() => setRound(nextRound(round, reach.messages))}>Try another</LinkButton>
      <LinkButton icon="copy" onClick={copy}>Copy</LinkButton>
    </div>
    {(sms || mail || canShare()) && <div className="g-sends">
      {sms && <a className="g-send" href={sms}><Icon name="text" />Text</a>}
      {mail && <a className="g-send" href={mail}><Icon name="mail" />Email</a>}
      {canShare() && <button type="button" className="g-send" onClick={() => shareText(text)}><Icon name="share" />Other app</button>}
    </div>}
  </Sheet>
}

/** `reach:<id>` writes to that person, without an id to whoever needs it, and asks when nobody does. */
export default function ReachSheet({ id, values, close }: SheetProps) {
  const data = useApp(), now = useNow()
  const [chosen, setChosen] = useState<string | null>(null)
  const reach = useMemo(() => id || chosen ? reachFor(data, (id || chosen)!, now) : someoneToReach(data, now), [data, id, chosen, now])
  if (id && !reach) return <Gone title="Write a message" text="This person is no longer here." close={close} />
  if (!reach) return <Sheet title="Write to someone" onClose={close} foot={<Button wide onClick={close}>Close</Button>}>
    <PersonChoice label="Who do you want to write to?" value={chosen} onChange={setChosen} />
  </Sheet>
  return <Writer key={reach.id} reach={reach} card={values.card} close={close} />
}
