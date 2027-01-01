// What GURU keeps of older data before it is replaced: a restore, a fresh start, a repair, an imported file.
import { failure, type Saved } from './store'

export interface KeptCopy { key: string; kind: 'recovery' | 'backup' | 'import'; at: string; bytes: number }
// A function avoids a module-initialisation cycle when the store starts itself.
function copyKey(key: string) { return /^guru\.(recovery|backup|import)\.(\d+)\.(\d+)$/.exec(key) }

function storage(): Storage | undefined {
  try { return globalThis.localStorage } catch { return undefined }
}

/** Newest first. */
export function keptCopies(from: Storage | undefined = storage()): KeptCopy[] {
  const found: (KeptCopy & { order: number[] })[] = []
  try {
    for (let i = 0; i < (from?.length ?? 0); i++) {
      const key = from!.key(i) ?? '', match = copyKey(key), text = match && from!.getItem(key)
      if (match && text) found.push({ key, kind: match[1] as KeptCopy['kind'], at: new Date(Number(match[2])).toISOString(), bytes: text.length * 2, order: [Number(match[2]), Number(match[3])] })
    }
  } catch { /* What cannot be read cannot be listed. */ }
  return found.sort((a, b) => b.order[0] - a.order[0] || b.order[1] - a.order[1]).map(({ order: _order, ...copy }) => copy)
}

export function readCopy(key: string): string | null {
  try { return copyKey(key) ? storage()?.getItem(key) ?? null : null } catch { return null }
}

/** Undo puts the same text back under the same key. */
export function dropCopy(key: string): Saved {
  const text = readCopy(key)
  if (text === null) return failure('gone')
  try { storage()!.removeItem(key) } catch { return failure('blocked') }
  return { ok: true, value: undefined, undo: () => {
    try { storage()!.setItem(key, text); return { ok: true, value: undefined } } catch { return failure('full') }
  } }
}

/** Imported files first, then oldest. The caller decides what this version can safely read. */
export function expendableCopies(from: Storage, readable: (text: string) => boolean): KeptCopy[] {
  return keptCopies(from).filter(copy => {
    const text = from.getItem(copy.key)
    return text !== null && readable(text)
  }).sort((a, b) => Number(b.kind === 'import') - Number(a.kind === 'import') || a.at.localeCompare(b.at) || Number(a.key.split('.').at(-1)) - Number(b.key.split('.').at(-1)))
}
