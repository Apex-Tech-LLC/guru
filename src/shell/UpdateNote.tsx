import { useEffect } from 'react'
import { toast } from '../parts'
import { reloadToUpdate, useUpdates } from '../pwa/updates'
export default function UpdateNote() {
  const { ready } = useUpdates()
  useEffect(() => { if (ready) toast('A new version is ready.', { action: 'Reload', onAction: reloadToUpdate, stay: true }) }, [ready])
  return null
}
