import type { AppData } from '../types'
export type MorningWay = 'push' | 'browser' | 'calendar'
export function useMorningWay(): MorningWay { return 'calendar' }
/** The browser's own settings forbid notes, so only the person can allow them again. */
export function morningsBlocked(): boolean { return false }
export async function turnOnMornings(): Promise<{ ok: true } | { ok: false; why: 'denied' | 'failed' }> { return { ok: false, why: 'failed' } }
export async function turnOffMornings(): Promise<void> {}
export async function saveMornings(_data: AppData, _now: Date): Promise<void> {}
/** Once, when GURU starts: keeps the coming mornings fresh while mornings are on. */
export function startMornings(): void {}
/** Part of "Delete everything": nothing of the saved mornings, the browser's note or the badge stays behind. */
export async function forgetMornings(): Promise<void> {}
