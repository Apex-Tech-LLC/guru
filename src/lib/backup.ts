import type { AppData } from '../types'
import { toast } from '../parts'
import { commit, exportJson, getStorage, rawData, rememberOriginalSaved } from '../state/store'
import { saveFile, type FileResult } from './file'
import { readNow } from './now'

/** Keep unknown fields in a newer file; remove credentials only at the locations we know. */
export function safeOriginal(raw: string): string {
  try {
    const value = JSON.parse(raw)
    let changed = false
    for (const settings of [value?.settings, value?.data?.settings]) {
      if (!settings || typeof settings !== 'object' || Array.isArray(settings)) continue
      if ('ai' in settings || 'serverToken' in settings) changed = true
      delete settings.ai; delete settings.serverToken
    }
    return changed ? JSON.stringify(value, null, 2) : raw
  } catch { return raw }
}

export async function saveBackup(): Promise<FileResult> {
  const now = readNow(), day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const { read } = getStorage(), readable = read === 'ok'
  const original = rawData() ?? ''
  const result = await saveFile(`guru-${read === 'unreadable' ? 'original' : 'backup'}-${day}.json`, readable ? exportJson() : safeOriginal(original), 'application/json')
  if (!readable && (result === 'shared' || result === 'downloaded')) rememberOriginalSaved(original)
  if (readable && (result === 'shared' || result === 'downloaded')) {
    commit(data => { data.settings.backup = { at: now.toISOString(), rev: data.rev + 1 } }, { undo: false })
  }
  return result
}

/** For every button that saves a backup: does it and says how it went. */
export async function saveBackupAndSay(): Promise<FileResult> {
  const what = getStorage().read === 'unreadable' ? 'The file' : 'Your backup'
  const result = await saveBackup()
  toast({ shared: `${what} is saved where you chose.`, downloaded: `${what} is in your downloads.`, cancelled: 'Nothing was saved.', failed: `${what} could not be saved. Try again.` }[result])
  return result
}

/** The second half of every sentence about the last backup. */
export function changesSince(data: AppData): string {
  const count = Math.max(0, data.rev - (data.settings.backup?.rev ?? 0))
  return count === 0 ? 'Nothing changed since then.' : count === 1 ? '1 change since then.' : `${count} changes since then.`
}
