import { useEffect } from 'react'
import { Banner, Button } from '../parts'
import { saveBackupAndSay } from '../lib/backup'
import { deviceWord } from '../lib/device'
import { openDrafts } from '../state/drafts'
import { getData, rawData, retryStorage, useStorage } from '../state/store'
export default function SaveBanner() {
  const health = useStorage()
  useEffect(() => {
    if (health.write === 'ok') return
    const wake = () => { if (document.visibilityState !== 'hidden') retryStorage() }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('pageshow', wake)
    return () => { document.removeEventListener('visibilitychange', wake); window.removeEventListener('pageshow', wake) }
  }, [health.write])
  if (health.write === 'ok') return null
  const text = health.write === 'full' ? `This ${deviceWord()} is out of space.` : "Your browser doesn't let GURU save here. A private window does that."
  const data = getData(), available = !!rawData() || data.rev > 0 || !!data.profile.name || openDrafts().length > 0
  return <Banner title="GURU can't save right now." text={text} action={available ? <Button size="s" onClick={() => { void saveBackupAndSay() }}>Save a backup</Button> : undefined} />
}
