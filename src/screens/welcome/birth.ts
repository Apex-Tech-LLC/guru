import { useEffect, useState } from 'react'
import type { BirthData, Place, Profile } from '../../types'
import type { DateBoxes } from '../../parts/DateField'
import { formPatch } from '../../state/actions'
import { readDraft, useDraft, writeDraft } from '../../state/drafts'
import { inVietnam } from '../../engine/places'
import { lunarMonthLength, lunarToSolar, vietnamClockNote } from '../../engine/lunar'

export const BIRTH_DRAFT = 'welcome-birth'
export const TIME_DRAFT = 'welcome-time'
export const FIND_DRAFT = 'welcome-find'
export const emptyBoxes: DateBoxes = { day: '', month: '', year: '' }
export const boxesOf = (date: string | null): DateBoxes => date ? { day: String(Number(date.slice(-2))), month: String(Number(date.slice(-5, -3))), year: date.startsWith('--') ? '' : date.slice(0, 4) } : { ...emptyBoxes }
export interface BirthdayForm { name: string; date: string | null; boxes: DateBoxes; paper: string | null }
export function birthdayForm(profile: Profile): BirthdayForm {
  const date = profile.sampleBirth ? null : profile.birth?.date ?? null
  return { name: profile.name, date, boxes: boxesOf(date), paper: profile.paperBirthDate ?? null }
}
function fieldsOf<T extends object>(stored: T, initial: T): T {
  return Object.fromEntries(Object.keys(initial).map(key => [key, Object.hasOwn(stored, key) ? stored[key as keyof T] : initial[key as keyof T]])) as T
}
/** Older Welcome drafts may contain opening snapshots; never write those back. */
export function useFormDraft<T extends object>(key: string, initial: T) {
  const [stored, set, clear, left] = useDraft(key, initial), form = fieldsOf(stored, initial)
  useEffect(() => {
    if (Object.keys(stored).some(key => !(key in initial))) set(form)
  }, [stored])
  return [form, set, clear, left] as const
}
// Both sheets and the mounted first step share the same persisted draft.
const listeners = new Set<() => void>()
export function writeBirthday(form: BirthdayForm) {
  writeDraft(BIRTH_DRAFT, fieldsOf(form, { name: '', date: null, boxes: emptyBoxes, paper: null } as BirthdayForm))
  listeners.forEach(listener => listener())
}
export function useBirthday(profile: Profile) {
  const [initial] = useState(() => birthdayForm(profile))
  const [form, set, clear, left] = useFormDraft(BIRTH_DRAFT, initial)
  useEffect(() => {
    const receive = () => set(readDraft(BIRTH_DRAFT, initial))
    listeners.add(receive)
    return () => { listeners.delete(receive) }
  }, [])
  return { form, set, clear, left }
}
export function birthdayPatch(form: BirthdayForm, zone: string, before: Profile) {
  const previous = before.sampleBirth ? undefined : before.birth
  const changed = previous?.date !== form.date
  const birth: BirthData | undefined = form.date ? {
    ...previous, date: form.date, dateTier: 'verified', timeTier: previous?.timeTier ?? 'not_public', placeTier: previous?.placeTier ?? 'not_public', zone: previous?.zone ?? previous?.place?.tz ?? zone,
    ...(changed && previous?.timeTier === 'estimated' ? { time: undefined, timeTier: 'not_public', timeWindow: undefined } : {}),
  } : undefined
  return formPatch(before, { ...before, name: form.name.trim(), birth, sampleBirth: false, paperBirthDate: form.paper ?? undefined, ...(changed ? { discovery: undefined } : {}) })
}
export const timeParts = [
  { value: 'early', label: 'Early morning', from: '04:00', to: '07:00' },
  { value: 'morning', label: 'Morning', from: '07:00', to: '11:00' },
  { value: 'midday', label: 'Midday', from: '11:00', to: '14:00' },
  { value: 'afternoon', label: 'Afternoon', from: '14:00', to: '18:00' },
  { value: 'evening', label: 'Evening', from: '18:00', to: '22:00' },
  { value: 'night', label: 'Night', from: '22:00', to: '04:00' },
]
export interface TimeForm { date: string | null; knows: 'yes' | 'roughly' | 'no'; time: string | null; part: string; place: Place | null; finding: boolean; found?: { mid: string; from: string; to: string } }
export function timeForm(profile: Profile): TimeForm {
  const birth = profile.sampleBirth ? undefined : profile.birth
  const part = timeParts.find(p => p.from === birth?.timeWindow?.from && p.to === birth?.timeWindow?.to)?.value ?? ''
  return { date: birth?.date ?? null, knows: birth?.time && birth.timeTier === 'verified' ? 'yes' : birth?.timeWindow ? 'roughly' : 'no', time: birth?.timeTier === 'verified' ? birth.time ?? null : null, part, place: birth?.place ?? null, finding: false, found: birth?.time && birth.timeTier === 'estimated' && birth.timeWindow ? { mid: birth.time, ...birth.timeWindow } : undefined }
}
export function windowOf(form: TimeForm) {
  const part = form.knows === 'roughly' ? timeParts.find(p => p.value === form.part) : null
  return part ? { from: part.from, to: part.to } : undefined
}
export function savedBirth(form: TimeForm, birth: BirthData, found = form.found): BirthData {
  const known = form.knows === 'yes' && !!form.time
  const samePlace = JSON.stringify(form.place ?? null) === JSON.stringify(birth.place ?? null)
  return {
    ...birth, place: form.place ?? undefined, placeTier: form.place ? 'verified' : 'not_public', zone: form.place?.tz ?? birth.zone ?? birth.place?.tz ?? 'UTC',
    utcOffset: samePlace ? birth.utcOffset : undefined, utcOffsetManual: samePlace ? birth.utcOffsetManual : undefined,
    time: found?.mid ?? (known ? form.time! : undefined), timeTier: found ? 'estimated' : known ? 'verified' : 'not_public',
    timeWindow: found ? { from: found.from, to: found.to } : windowOf(form),
  }
}
export function clockNote(date: string, place: Place | null, time: string | null): string | null {
  if (!time || !place || place.lat >= 17 || !inVietnam(place)) return null
  return vietnamClockNote(date, 'south').offset === 8 ? 'In the South, clocks were one hour ahead in those years. GURU counts with that.' : null
}
export function westernBirthday(day: number, month: number, year: number, leap: boolean): string | null {
  if (!Number.isInteger(day) || day < 1 || day > lunarMonthLength(month, year, leap)) return null
  const result = lunarToSolar(day, month, year, leap)
  return result ? `${result.year}-${String(result.month).padStart(2, '0')}-${String(result.day).padStart(2, '0')}` : null
}
export const hoursOf = (value: string) => { const [h, m] = value.split(':').map(Number); return h + m / 60 }
export const timeOf = (hour: number) => `${String(Math.floor(hour) % 24).padStart(2, '0')}:${String(Math.round(hour % 1 * 60)).padStart(2, '0')}`
