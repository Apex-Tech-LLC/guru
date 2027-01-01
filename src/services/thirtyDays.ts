import type { AppData, MorningKind } from '../types'
export async function thirtyDays(_data: AppData, _now: Date, _o: { kinds: MorningKind[]; remindBefore: number }): Promise<{ result: 'shared' | 'downloaded' | 'cancelled' | 'failed'; count: number }> {
  return { result: 'failed', count: 0 }
}
