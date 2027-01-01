import { Banner, Button } from '../parts'
import { saveBackup } from '../lib/backup'
import { deviceWord } from '../lib/device'
import { useStorage } from '../state/store'
export default function SaveBanner() {
  const health = useStorage()
  if (health.write === 'ok') return null
  const text = health.write === 'full' ? `This ${deviceWord()} is out of space.` : "Your browser doesn't let GURU save here. A private window does that."
  return <Banner title="GURU can't save right now." text={text} action={<Button size="s" onClick={() => { void saveBackup() }}>Save a backup</Button>} />
}
