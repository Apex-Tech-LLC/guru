import { Bind, Button, Page, StepPage, Torn, Under } from '../parts'
import { saveBackup } from '../lib/backup'
import { openSheet } from '../lib/sheet'
import { useInk } from '../lib/theme'
import { tell } from '../lib/tell'
import { startFresh } from '../state/store'

export default function Recovery({ kind }: { kind: 'unread' | 'newer' }) {
  useInk('blank', { top: 'ink' })
  return <StepPage day="blank" top={<section className="g-leaf"><Bind><span className="g-word">GURU</span></Bind><Torn day="blank" /><Page><h1 className="g-say">{kind === 'unread' ? 'GURU could not read what was saved here.' : 'This data needs a newer GURU.'}</h1></Page><Under day="blank" first /></section>} foot={<>
    <Button wide onClick={() => { void saveBackup() }}>{kind === 'unread' ? 'Save the original file' : 'Save a backup first'}</Button>
    {kind === 'newer' ? <Button kind="quiet" wide onClick={() => location.reload()}>Reload</Button> : <div className="g-btns"><Button kind="quiet" onClick={() => openSheet('restore')}>Restore a backup</Button><Button kind="quiet" onClick={() => { tell(startFresh(), 'Ready to start again') }}>Start fresh</Button></div>}
  </>}><p className="g-voice">Nothing is deleted. Save the file first.</p></StepPage>
}
