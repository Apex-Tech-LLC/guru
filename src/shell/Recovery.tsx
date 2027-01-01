import { useState } from 'react'
import { Button, Fold, toast } from '../parts'
import { saveBackupAndSay } from '../lib/backup'
import { deviceWord } from '../lib/device'
import { openSheet } from '../lib/sheet'
import { getBeta, rawData, setBeta, startFresh } from '../state/store'
import { findNewerAndReload, useOnline } from '../pwa/updates'
import Halt from './Halt'

export function unreadReason(raw: string): string {
  const other = "What is saved here does not look like GURU's data."
  if (!raw.trimStart().startsWith('{')) return other
  try { JSON.parse(raw); return other }
  catch (error) {
    const text = error instanceof Error ? error.message : ''
    const position = /position (\d+)/.exec(text)
    return /end of|unterminated|unexpected eof/i.test(text) || !!position && Number(position[1]) >= raw.trimEnd().length
      ? `The saved file ends in the middle of a word. This can happen when a ${deviceWord()} runs out of space.`
      : 'A part in the middle of the saved file is damaged.'
  }
}
function looked(): boolean { try { return sessionStorage.getItem('guru.newer-looked') === __BUILD_ID__ } catch { return false } }
export default function Recovery({ kind }: { kind: 'unread' | 'newer' }) {
  const [hasLooked] = useState(looked)
  const [busy, setBusy] = useState(false), [failure, setFailure] = useState(''), online = useOnline()
  const fresh = () => {
    const result = startFresh()
    if (!result.ok) { setFailure(result.message); return }
    setBeta({...getBeta(), onboarded:false})
    toast(`A fresh start. The old file is kept on this ${deviceWord()}.`)
  }
  const message = kind === 'unread' ? 'Nothing is deleted. Save the file first. Then restore a backup, or start fresh.'
    : !online ? 'You are offline. GURU needs the internet once to get the newest version.'
    : hasLooked ? 'GURU looked for a newer version and found none. Try again later. Your data stays here.'
    : 'Reload to get the newest version. What you saved stays where it is.'
  return <Halt title={kind === 'unread' ? 'GURU could not read what was saved here.' : 'This was saved by a newer GURU.'} foot={kind === 'unread' ? <>
    <Button size="l" icon="save" wide onClick={() => { void saveBackupAndSay() }}>Save the original file</Button>
    <div className="g-btns is-fill g-halt-b"><Button kind="quiet" onClick={() => openSheet('restore')}>Restore a backup</Button><Button kind="quiet" onClick={fresh}>Start fresh</Button></div>
  </> : <>
    <Button size="l" icon="redo" wide busy={busy} onClick={() => { setBusy(true); void findNewerAndReload() }}>Reload</Button>
    <button type="button" className="g-link g-stop" onClick={() => { void saveBackupAndSay() }}>Save a backup first</button>
  </>}>
    <p className="g-voice is-s">{message}</p>
    {kind === 'unread' && <Fold title="What GURU found"><p className="g-sub">{unreadReason(rawData() ?? '')}</p><p className="g-sub">The file holds everything you wrote here, so keep it to yourself.</p></Fold>}
    {failure && <p className="g-sub" role="status">{failure}</p>}
  </Halt>
}
