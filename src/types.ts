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
}

export interface Note {
  id: string
  at: string
  text: string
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
  birthSource?: string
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
}

export interface Review {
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
export type Theme = 'light' | 'dark'

export interface AiSettings {
  kind: 'gemini' | 'openai'
  key: string
  model: string
  /** Only for OpenAI-compatible servers. */
  baseUrl?: string
}

export interface Settings {
  readingStyle: ReadingStyle
  tradition: Tradition
  ai?: AiSettings
  serverUrl?: string
  serverToken?: string
}

export interface Profile {
  name: string
  email?: string
  gender?: 'female' | 'male'
  birth?: BirthData
  currentPlace?: Place
  /** True while the birthday is the sample one, until the user enters their own. */
  sampleBirth?: boolean
}

export interface ChatCard {
  type: 'verify' | 'pick-date' | 'brief' | 'lunar' | 'person' | 'facts'
  data: unknown
}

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
  version: 1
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
