import { commit, exportJson, getStorage, rawData } from '../state/store'
import { readNow } from './now'

import { saveFile, type FileResult } from './file'

export async function saveBackup(): Promise<FileResult> {
  const now = readNow(), day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const readable = getStorage().read === 'ok'
  const result = await saveFile(`guru-backup-${day}.json`, readable ? exportJson() : rawData() ?? '', 'application/json')
  if (readable && (result === 'shared' || result === 'downloaded')) {
    commit(data => { data.settings.backup = { at: now.toISOString(), rev: data.rev + 1 } }, { undo: false })
  }
  return result
}
