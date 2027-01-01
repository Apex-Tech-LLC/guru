import { useMemo, useReducer } from 'react'
import { Button, Icon, Rows, Section, SwitchRow, toast } from '../../parts'
import { isoDate } from '../../engine/dates'
import { formatOf } from '../../lib/format'
import { saveBackupAndSay, safeOriginal } from '../../lib/backup'
import { deviceWord, isIos, isStandalone, keepNote } from '../../lib/device'
import { saveFile, type FileResult } from '../../lib/file'
import { useNow } from '../../lib/now'
import { openSheet } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { clearSample, hasSample, loadSample } from '../../state/actions'
import { dropCopy, keptCopies, readCopy, type KeptCopy } from '../../state/copies'
import { useApp } from '../../state/store'
import type { Settings } from '../../types'
import { backupSub, staysText } from './say'

const SAID: Record<FileResult, string> = { shared: 'The file is saved where you chose.', downloaded: 'The file is in your downloads.', cancelled: 'Nothing was saved.', failed: 'The file could not be saved. Try again.' }

/** What the file holds can hold the AI key, so only `safeOriginal` of it ever leaves. */
function saveCopy(copy: KeptCopy): void {
  const text = readCopy(copy.key)
  if (text === null) { toast(SAID.failed); return }
  void saveFile(`guru-older-${isoDate(new Date(copy.at))}.json`, safeOriginal(text), 'application/json').then(result => toast(SAID[result]))
}

function KeptCopies({ copies, clock, changed }: { copies: KeptCopy[]; clock: Settings['clock']; changed(): void }) {
  const device = deviceWord(), f = formatOf({ clock })
  const drop = (copy: KeptCopy) => {
    const result = dropCopy(copy.key), undo = result.ok ? result.undo : undefined
    tell(undo && result.ok ? { ...result, undo: () => { const back = undo(); changed(); return back } } : result, 'The older file is deleted.')
    changed()
  }
  return <>{copies.map(copy => {
    const at = new Date(copy.at)
    return <div className="g-kept" key={copy.key}>
      <p className="g-strong">An older file is kept on this {device}</p>
      <p className="g-sub">{f.day(at, { year: true })}, {f.time(at)}</p>
      <div className="g-btns"><Button kind="quiet" size="s" icon="save" onClick={() => saveCopy(copy)}>Save it</Button>
        <Button kind="quiet" size="s" icon="trash" onClick={() => drop(copy)}>Delete it</Button></div>
    </div>
  })}</>
}

export default function YourData() {
  const data = useApp(), now = useNow(), device = deviceWord(), keep = keepNote()
  const [tick, changed] = useReducer((n: number) => n + 1, 0)
  // A restore writes a copy of what stood here, so the list is read again whenever the data changes.
  const copies = useMemo(() => keptCopies(), [data, tick])
  return <Section title="Your data">
    {keep && <div className="g-note is-do"><Icon name="home" /><p><b>{keep.title}</b>{keep.text}</p><Button size="s" onClick={() => openSheet('install')}>Show me how</Button></div>}
    <p>{staysText(device, isIos() && isStandalone())}</p>
    <div className="g-btns g-foot">
      <Button icon="save" onClick={() => { void saveBackupAndSay() }}>Save a backup</Button>
      <Button kind="quiet" icon="open" onClick={() => openSheet('restore')}>Restore</Button>
    </div>
    <p className="g-sub g-foot">{backupSub(data, now)}</p>
    <KeptCopies copies={copies} clock={data.settings.clock} changed={changed} />
    <div className="g-foot"><Rows>
      <SwitchRow title="Sample people" sub="Six made-up people to look around with" on={hasSample(data)}
        onChange={on => { if (on) tell(loadSample(), 'Sample people are here.'); else tell(clearSample(), 'Sample people are removed.') }} />
      <button type="button" className="g-row g-danger" onClick={() => openSheet('delete-all')}><Icon name="trash" /><span className="g-row-t"><b>Delete everything</b></span></button>
    </Rows></div>
  </Section>
}
