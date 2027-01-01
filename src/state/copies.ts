// What GURU keeps of older data before it is replaced: a restore, a fresh start, a repair, an imported file.
import { failure, type Saved } from './store'

export interface KeptCopy { key: string; kind: 'recovery' | 'backup' | 'import'; at: string; bytes: number }
const KEY = /^guru\.(recovery|backup|import)\.(\d+)\.(\d+)$/

function storage(): Storage | undefined {
  try { return globalThis.localStorage } catch { return undefined }
}

/** Newest first. */
export function keptCopies(from: Storage | undefined = storage()): KeptCopy[] {
  const found: (KeptCopy & { order: number[] })[] = []
  try {
    for (let i = 0; i < (from?.length ?? 0); i++) {
      const key = from!.key(i) ?? '', match = KEY.exec(key), text = match && from!.getItem(key)
      if (match && text) found.push({ key, kind: match[1] as KeptCopy['kind'], at: new Date(Number(match[2])).toISOString(), bytes: text.length * 2, order: [Number(match[2]), Number(match[3])] })
    }
  } catch { /* What cannot be read cannot be listed. */ }
  return found.sort((a, b) => b.order[0] - a.order[0] || b.order[1] - a.order[1]).map(({ order: _order, ...copy }) => copy)
}

export function readCopy(key: string): string | null {
  try { return KEY.test(key) ? storage()?.getItem(key) ?? null : null } catch { return null }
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
