// Shared data shapes. Field names follow the GURU app contract where one
// exists (Fact, Window, InboxItem, Goal), so the live adapter can map them 1:1.

/** How sure GURU is about a fact. Shown as Verified, Estimated, Not Public. */
export type Tier = 'verified' | 'estimated' | 'not_public'

export interface Fact {
  label: string
  value: string
  tier: Tier
  source?: string
}

export type Role =
  | 'boss'
  | 'coworker'
  | 'report'
  | 'co-founder'
  | 'client'
  | 'investor'
  | 'partner'
  | 'dating'
  | 'friend'
  | 'family'
  | 'other'

export type Framing = 'workplace' | 'romantic' | 'platonic' | 'family'

/** Only set when the person (or the user) said so. Never guessed from a name. */
export type Pronoun = 'she' | 'he' | 'they'

export type Circle = 'inner' | 'active' | 'everyone'

export interface Place {
  name: string
  lat: number
  lon: number
  /** IANA zone, used to work out the clock offset on a given date. */
  tz?: string
}

export interface BirthData {
  /** YYYY-MM-DD, Western (Gregorian) calendar. */
  date: string
  dateTier: Tier
  /** HH:MM local clock time, if known. */
  time?: string
  timeTier: Tier
  /** For an estimated time: the window it falls in. */
  timeWindow?: { from: string; to: string }
  place?: Place
  placeTier: Tier
  /** Clock offset from UTC at birth, in hours. Worked out from place and date unless set by hand. */
  utcOffset?: number
  utcOffsetManual?: boolean
  zone?: string
}

export interface Note {
  id: string
  at: string
  text: string
  meetingId?: string
  kind?: 'note' | 'debrief'
}

export interface FollowUp {
  id: string
  text: string
  due?: string
  createdAt: string
  doneAt?: string
  meetingId?: string
}

export interface Person {
  id: string
  name: string
  role: Role
  pronoun?: Pronoun
  org?: string
  title?: string
  circle: Circle
  birth?: Partial<BirthData> & { monthDay?: string }
  lives?: Place
  birthSource?: string
  phone?: string
  email?: string
  followUps: FollowUp[]
  quietUntil?: string
  notes: Note[]
  /** "How they tick" lines the user wrote. Derived lines are added on top. */
  manual: string[]
  lastContact?: string
  createdAt: string
  sample?: boolean
}

export interface Meeting {
  id: string
  title: string
  /** ISO date-time (local, with offset). */
  start: string
  minutes: number
  attendeeIds: string[]
  goal?: string
  place?: string
  outcome?: 'well' | 'mixed' | 'hard'
  debriefAt?: string
  said?: 'best' | 'good' | 'even' | 'careful'
  cancelled?: boolean
  source?: { calendar: string; uid: string; occurrence?: string; stamp?: string; seen: { title: string; start: string; minutes: number; place?: string } }
  sample?: boolean
}

export type Horizon = 'week' | 'month' | 'year' | 'life'

export interface Goal {
  id: string
  horizon: Horizon
  title: string
  target_date?: string
  status: 'active' | 'done' | 'archived'
  createdAt: string
  doneAt?: string
  perWeek?: number
  ticks?: string[]
  sample?: boolean
}

export interface Review {
  goalId?: string
  id: string
  kind: 'weekly' | 'monthly'
  at: string
  went_well: string
  got_in_way: string
  next_focus: string
}

export type PulseRating = 'spot_on' | 'mixed' | 'off'

export interface Pulse {
  id: string
  at: string
  date: string
  rating: PulseRating
  note?: string
  meetingId?: string
  said?: 'strong' | 'steady' | 'slow'
  sample?: boolean
}

export interface KeepDate {
  id: string
  title: string
  personId?: string
  calendar: 'solar' | 'lunar'
  month: number
  day: number
  leap?: boolean
  createdAt: string
  sample?: boolean
}

export interface InboxAction {
  label: string
  /** Sends this text into Chat. */
  message?: string
  /** Opens this place inside the app. */
  link?: string
}

export interface InboxItem {
  id: string
  at: string
  kind: string
  text: string
  read: boolean
  actions: InboxAction[]
}

export interface Window {
  start: string
  end: string
  label: string
  quality: 'good' | 'careful'
  why: string
  tier: Tier
}

export type ReadingStyle = 'plain' | 'astro'
export type Tradition = 'western' | 'tuvi' | 'bazi' | 'combined'

export interface AiSettings {
  kind: 'gemini' | 'openai'
  key: string
  model: string
  /** Only for OpenAI-compatible servers. */
  baseUrl?: string
}

export type MorningKind = 'brief' | 'window' | 'prep' | 'birthday' | 'follow-up' | 'date'

export interface Settings {
  clock: 'auto' | '12' | '24'
  waking: [number, number]
  workdays: number[]
  workHours: [number, number]
  lunar: boolean
  calendarApp: 'ask' | 'google' | 'file'
  remindBefore: number
  morning: { on: boolean; kinds: MorningKind[] }
  backup?: { at: string; rev: number }
  seen: Record<string, string>
  readingStyle: ReadingStyle
  tradition: Tradition
  ai?: AiSettings
  serverUrl?: string
  serverToken?: string
}

export interface Profile {
  chapters?: Record<string, string>
  name: string
  paperBirthDate?: string
  discovery?: { at: string; confidence: string }
  email?: string
  gender?: 'female' | 'male'
  birth?: BirthData
  currentPlace?: Place
  /** True while the birthday is the sample one, until the user enters their own. */
  sampleBirth?: boolean
}

export type Purpose = 'ask' | 'hard-talk' | 'first-meeting' | 'sign' | 'launch' | 'travel' | 'together' | 'start' | 'finish'

export type Draft =
  | { kind: 'note'; personId: string; text: string }
  | { kind: 'follow-up'; personId: string; text: string; due?: string }
  | { kind: 'meeting'; title: string; start: string; minutes: number; personIds: string[]; names: string[] }
  | { kind: 'goal'; horizon: Horizon; title: string }
  | { kind: 'date'; title: string; calendar: 'solar' | 'lunar'; month: number; day: number; personId?: string }

export type ChatCard =
  | { type: 'day'; date: string }
  | { type: 'window'; date: string; start: string; end: string }
  | { type: 'dates'; purpose: Purpose; personId?: string; picks: { date: string; start?: string; end?: string }[] }
  | { type: 'someone'; personId: string }
  | { type: 'prep'; meetingId: string }
  | { type: 'cycle'; cycleId: string; year: number }
  | { type: 'goal-list'; horizon: Horizon }
  | { type: 'moon-date'; date: string }
  | { type: 'known'; personId?: string }
  | { type: 'draft'; draft: Draft; state: 'open' | 'saved' | 'dropped'; savedId?: string }
  | { type: 'verify' | 'pick-date' | 'brief' | 'lunar' | 'person' | 'facts'; data: unknown }

export interface ChatMessage {
  id: string
  at: string
  from: 'user' | 'guru'
  text: string
  cards?: ChatCard[]
  /** Quick replies shown under a GURU message. */
  replies?: string[]
  source?: 'offline' | 'ai' | 'server'
}

export interface AppData {
  version: 2
  rev: number
  dates: KeepDate[]
  profile: Profile
  settings: Settings
  people: Person[]
  meetings: Meeting[]
  goals: Goal[]
  reviews: Review[]
  pulses: Pulse[]
  inbox: InboxItem[]
  chat: ChatMessage[]
}

/** Objects carry only edited fields; arrays are replaced as a whole, and undefined clears a field. */
export type Patch<T> = {
  [K in keyof T]?: NonNullable<T[K]> extends readonly unknown[] ? T[K] : NonNullable<T[K]> extends object ? Patch<NonNullable<T[K]>> | undefined : T[K] | undefined
}

// File previews and save actions share these import shapes.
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
