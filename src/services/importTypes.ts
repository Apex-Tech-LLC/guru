// Temporary shared contract until package D1 lands these shapes in src/types.ts.
export type MeetingField = 'title' | 'start' | 'minutes' | 'place'
export interface CalendarEntry {
  title: string
  start: string
  minutes: number
  place?: string
  source: { calendar: string; uid: string; occurrence?: string; stamp?: string }
  people: { name: string; email?: string }[]
}
export interface CalendarPlan {
  file: string
  range: { from: string; to: string }
  added: CalendarEntry[]
  changed: { id: string; entry: CalendarEntry; fields: MeetingField[] }[]
  conflicts: { id: string; entry: CalendarEntry; fields: MeetingField[] }[]
  cancelled: { id: string; title: string; start: string }[]
  checkTime: { entry: CalendarEntry; zone: string }[]
  birthdays: { name: string; month: number; day: number; year?: number }[]
  skipped: { title: string; when: string; why: string }[]
}
export interface PersonDraft {
  name: string
  org?: string
  title?: string
  phone?: string
  email?: string
  birthDate?: string
  monthDay?: string
}
export interface PeoplePlan {
  added: PersonDraft[]
  changed: { id: string; draft: PersonDraft; adds: string[] }[]
  questions: { id: string; draft: PersonDraft; mine: string; theirs: string }[]
  same: number
  skipped: { name: string; why: string }[]
}
