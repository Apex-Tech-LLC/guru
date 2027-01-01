import { commit, exportJson, getStorage, rawData } from '../state/store'
import { readNow } from './now'

export type FileResult = 'shared' | 'downloaded' | 'cancelled' | 'failed'
export async function saveFile(name: string, text: string, type: string): Promise<FileResult> {
  let url: string | undefined
  try {
    const file = new File([text], name, { type })
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] })
      return 'shared'
    }
    url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url; link.download = name
    document.body.append(link); link.click(); link.remove()
    // Let the browser take the file before revoking its address.
    const downloadUrl = url
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
    url = undefined
    return 'downloaded'
  } catch (error) {
    return error instanceof Error && error.name === 'AbortError' ? 'cancelled' : 'failed'
  } finally { if (url) URL.revokeObjectURL(url) }
}
export async function saveBackup(): Promise<FileResult> {
  const now = readNow(), day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const readable = getStorage().read === 'ok'
  const result = await saveFile(`guru-backup-${day}.json`, readable ? exportJson() : rawData() ?? '', 'application/json')
  if (readable && (result === 'shared' || result === 'downloaded')) {
    commit(data => { data.settings.backup = { at: now.toISOString(), rev: data.rev + 1 } }, { undo: false })
  }
  return result
}
