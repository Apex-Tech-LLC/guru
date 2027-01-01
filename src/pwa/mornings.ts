import type { AppData } from '../types'
export type MorningWay = 'push' | 'browser' | 'calendar'
export function useMorningWay(): MorningWay { return 'calendar' }
export async function turnOnMornings(): Promise<{ ok: true } | { ok: false; why: 'denied' | 'failed' }> { return { ok: false, why: 'failed' } }
export async function turnOffMornings(): Promise<void> {}
export async function saveMornings(_data: AppData, _now: Date): Promise<void> {}
