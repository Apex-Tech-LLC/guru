import { useRef, useState } from 'react'
import { Button, Counts, Sheet, SwitchRow } from '../../parts'
import { saveBackup } from '../../lib/backup'
import { deviceWord } from '../../lib/device'
import { fileTypes } from '../../lib/file'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { useApp, getStorage, previewBackup, restoreBackup, type BackupPreview } from '../../state/store'
import { Problem } from './common'
import { countItems, countsOf, holdsText, replacesText, savedOn } from './say'

/** Looks at a file before anything is replaced. Nothing changes until "Restore". */
export default function RestoreSheet({ close }: SheetProps) {
  const data = useApp(), file = useRef<HTMLInputElement>(null), running = useRef(false)
  const [preview, setPreview] = useState<BackupPreview | null>(null), [problem, setProblem] = useState<string | null>(null)
  const [first, setFirst] = useState(true), [lost, setLost] = useState(false), [busy, setBusy] = useState(false)
  const device = deviceWord(), readable = getStorage().read === 'ok', here = readable ? replacesText(data, device) : null
  const choose = async (chosen: File | undefined) => {
    if (!chosen) return
    try { setPreview(previewBackup(await chosen.text())); setProblem(null); setLost(false) }
    catch (error) { setPreview(null); setProblem(error instanceof Error ? error.message : 'GURU could not read this file. Choose a backup that GURU saved.') }
  }
  // The file is saved first, from the tap itself: a phone hands out a file only then.
  const restore = () => {
    if (!preview || running.current) return
    running.current = true; setBusy(true); setLost(false)
    const done = () => { running.current = false; setBusy(false) }
    void (here && first ? saveBackup() : Promise.resolve('shared' as const)).then(result => {
      if (result !== 'shared' && result !== 'downloaded') { setLost(true); done(); return }
      const restored = restoreBackup(preview)
      if (!restored.ok) { tell(restored, ''); setProblem(restored.message); done(); return }
      tell(restored, 'Your backup is restored.')
      done(); close()
    })
  }
  const input = <input ref={file} type="file" hidden accept={fileTypes('.json,application/json')} aria-label="Backup file" onChange={event => { const [chosen] = event.target.files ?? []; event.target.value = ''; void choose(chosen) }} />
  if (!preview) return <Sheet title="Restore a backup" onClose={close} foot={<Button wide icon="open" onClick={() => file.current?.click()}>Choose the file</Button>}>
    <p className="g-voice is-s">Choose the file that GURU saved: its name begins with “guru-backup”.</p>
    {problem && <Problem>{problem}</Problem>}
    {input}
  </Sheet>
  const counts = countsOf(preview.data), saved = savedOn(preview.exported, data.settings)
  return <Sheet title="Restore this backup?" onClose={close} foot={<>
    {lost && <Problem>Your backup was not saved, so nothing was changed.</Problem>}
    <div className="g-btns is-fill"><Button kind="quiet" onClick={close}>Cancel</Button><Button busy={busy} onClick={restore}>Restore</Button></div></>}>
    {saved && <p>{saved}</p>}
    {countItems(counts).length ? <Counts items={countItems(counts)} /> : <p className="g-voice is-s">{holdsText(counts)}</p>}
    {problem && <Problem>{problem}</Problem>}
    {here && <>
      <p className="g-sub">{here}</p>
      <div className="g-rows g-foot"><SwitchRow title="Save what is here first" on={first} onChange={setFirst} /></div>
    </>}
  </Sheet>
}
