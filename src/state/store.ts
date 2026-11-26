// App state, saved in this browser. One small store, read by every screen
// through useApp(); every change is saved straight away.
import { useSyncExternalStore } from 'react'
import type { AppData, Theme } from '../types'

const DATA_KEY = 'guru.data.v1'
const THEME_KEY = 'guru.theme'
const BETA_KEY = 'guru.beta'

export function emptyData(): AppData {
  return {
    version: 1,
    profile: { name: '' },
    settings: { readingStyle: 'plain', tradition: 'western' },
    people: [],
    meetings: [],
    goals: [],
    reviews: [],
    pulses: [],
    inbox: [],
    chat: [],
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or blocked: the app keeps working for this visit.
  }
}

/** Fills in anything missing from older or imported data. */
export function normalise(d: Partial<AppData> | null | undefined): AppData {
  const e = emptyData()
  if (!d || typeof d !== 'object') return e
  return {
    version: 1,
    profile: { ...e.profile, ...(d.profile ?? {}) },
    settings: { ...e.settings, ...(d.settings ?? {}) },
    people: Array.isArray(d.people) ? d.people.map((p) => ({ ...p, notes: p.notes ?? [], manual: p.manual ?? [], circle: p.circle ?? 'everyone' })) : [],
    meetings: Array.isArray(d.meetings) ? d.meetings : [],
    goals: Array.isArray(d.goals) ? d.goals : [],
    reviews: Array.isArray(d.reviews) ? d.reviews : [],
    pulses: Array.isArray(d.pulses) ? d.pulses : [],
    inbox: Array.isArray(d.inbox) ? d.inbox : [],
    chat: Array.isArray(d.chat) ? d.chat.slice(-200) : [],
  }
}

let state: AppData = normalise(readJson<Partial<AppData> | null>(DATA_KEY, null))
const listeners = new Set<() => void>()

export function getData(): AppData {
  return state
}

export function setData(update: (d: AppData) => AppData): void {
  state = update(state)
  writeJson(DATA_KEY, state)
  listeners.forEach((l) => l())
}

export function replaceData(d: AppData): void {
  setData(() => normalise(d))
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useApp(): AppData {
  return useSyncExternalStore(subscribe, getData, getData)
}

// ---------- beta gate ----------

export interface BetaState {
  unlocked: boolean
  at?: string
  /** Set once the tester has finished the first-run steps. */
  onboarded?: boolean
}

let beta: BetaState = readJson<BetaState>(BETA_KEY, { unlocked: false })
const betaListeners = new Set<() => void>()

export function getBeta(): BetaState {
  return beta
}
export function setBeta(b: BetaState): void {
  beta = b
  writeJson(BETA_KEY, b)
  betaListeners.forEach((l) => l())
}
export function useBeta(): BetaState {
  return useSyncExternalStore(
    (l) => {
      betaListeners.add(l)
      return () => betaListeners.delete(l)
    },
    getBeta,
    getBeta,
  )
}

/** Sign out: forget the unlock and every saved record in this browser. */
export function signOut(): void {
  try {
    localStorage.removeItem(DATA_KEY)
    localStorage.removeItem(BETA_KEY)
  } catch {
    // ignore
  }
  state = emptyData()
  beta = { unlocked: false }
  listeners.forEach((l) => l())
  betaListeners.forEach((l) => l())
}

// ---------- theme ----------

let theme: Theme = readJson<Theme>(THEME_KEY, 'light') === 'dark' ? 'dark' : 'light'
const themeListeners = new Set<() => void>()

export function applyTheme(t: Theme): void {
  document.documentElement.setAttribute('data-theme', t)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0b0b0b' : '#f1f1ee')
}

export function setTheme(t: Theme): void {
  theme = t
  writeJson(THEME_KEY, t)
  applyTheme(t)
  themeListeners.forEach((l) => l())
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (l) => {
      themeListeners.add(l)
      return () => themeListeners.delete(l)
    },
    () => theme,
    () => theme,
  )
}

/** Everything the user has, as a file they can keep. */
export function exportJson(): string {
  // Keys and tokens stay in this browser; they are never written to a file.
  const settings = { ...state.settings, ai: undefined, serverToken: undefined }
  return JSON.stringify({ app: 'guru', exported: new Date().toISOString(), data: { ...state, settings } }, null, 2)
}

export function importJson(text: string): AppData {
  const j = JSON.parse(text)
  const d = j && typeof j === 'object' && 'data' in j ? j.data : j
  if (!d || typeof d !== 'object' || !('profile' in d)) throw new Error('That file is not a GURU export.')
  const n = normalise(d)
  // Never import someone else's keys or server tokens.
  n.settings = { ...n.settings, ai: state.settings.ai, serverToken: state.settings.serverToken }
  return n
}
