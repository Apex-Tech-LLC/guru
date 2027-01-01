import { useEffect } from 'react'
import { toast } from '../parts'
import { useNow } from '../lib/now'
import { lookAgain, reloadToUpdate, useUpdates } from '../pwa/updates'
export default function UpdateNote() {
  const { ready } = useUpdates(), now = useNow()
  useEffect(() => { lookAgain() }, [now])
  useEffect(() => { if (ready) toast('A new version is ready.', { action: 'Reload', onAction: reloadToUpdate, stay: true }) }, [ready])
  return null
}
