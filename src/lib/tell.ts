import { toast } from '../parts/Toast'
import type { Saved } from '../state/store'
export function tell(result: Saved<unknown>, words: string): boolean {
  if (result.ok) {
    toast(words, result.undo ? { action: 'Undo', onAction: () => { tell(result.undo!(), 'Undone') } } : undefined)
  } else if (result.why !== 'full' && result.why !== 'blocked') toast(result.message)
  return result.ok
}
