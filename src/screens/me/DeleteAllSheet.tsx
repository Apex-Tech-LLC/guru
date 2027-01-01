import { useRef, useState } from 'react'
import { Button, Icon, Row, Sheet } from '../../parts'
import { saveBackupAndSay } from '../../lib/backup'
import { deviceWord } from '../../lib/device'
import { useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { goTo } from '../../router'
import { deleteEverything } from '../../state/actions'
import { useApp } from '../../state/store'
import { Problem } from './common'
import { lastOneSub, removesText } from './say'

/** The one thing GURU asks before it does. */
export default function DeleteAllSheet({ close }: SheetProps) {
  const data = useApp(), now = useNow(), running = useRef(false)
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null)
  const remove = async () => {
    if (running.current) return
    running.current = true; setBusy(true); setProblem(null)
    const result = await deleteEverything()
    running.current = false; setBusy(false)
    if (!result.ok) { setProblem(result.message); return }
    // The app itself leads to the first step of Welcome. Undo makes Welcome done again, so it leads back here.
    const undo = result.undo
    tell(undo ? { ...result, undo: () => { const back = undo(); if (back.ok) goTo({ name: 'me' }, { replace: true }); return back } } : result, 'Everything is deleted.')
  }
  return <Sheet title="Delete everything?" onClose={close} foot={<>
    {problem && <Problem>{problem}</Problem>}
    <Button wide onClick={close}>Keep everything</Button>
    <div className="g-btns is-fill g-halt-b"><Button kind="line" icon="trash" busy={busy} onClick={() => { void remove() }}>Delete everything</Button></div></>}>
    <p className="g-voice is-s">{removesText(data, deviceWord())}</p>
    <div className="g-rows g-foot"><Row lead={<Icon name="save" />} title="Save a backup first" sub={lastOneSub(data, now)} end={<Icon name="right" small className="g-chev" />} onClick={() => { void saveBackupAndSay() }} /></div>
  </Sheet>
}
