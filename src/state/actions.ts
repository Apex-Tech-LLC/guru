// Every change the screens make goes through here, so the rules (goal
// limit, workplace guard, sample data marking) live in one place.
import type { AppData, Goal, Horizon, Meeting, Person, PulseRating, Review, Settings, Profile, ChatCard } from '../types'
import { uid } from '../engine/dates'
import { addGoal as addGoalRule, archiveGoal, completeGoal, reopenGoal } from '../engine/goals'
import { coachReply, makeMessage } from '../engine/guruCoach'
import { refreshInbox } from '../engine/inbox'
import { SAMPLE_BIRTH, sampleMeetings, samplePeople } from '../engine/sample'
import { askAi } from '../services/aiProvider'
import { getData, setData } from './store'

export function go(hash: string): void {
  if (location.hash !== hash) location.hash = hash
}

export function updateProfile(patch: Partial<Profile>): void {
  setData((d) => ({ ...d, profile: { ...d.profile, ...patch } }))
}

export function updateSettings(patch: Partial<Settings>): void {
  setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }))
}

// ---------- holding box ----------

export function syncInbox(now = new Date()): void {
  const add = refreshInbox(getData(), now)
  if (add.length) setData((d) => ({ ...d, inbox: [...add, ...d.inbox].slice(0, 60) }))
}

export function markAllRead(): void {
  setData((d) => ({ ...d, inbox: d.inbox.map((i) => ({ ...i, read: true })) }))
}

export function markRead(id: string): void {
  setData((d) => ({ ...d, inbox: d.inbox.map((i) => (i.id === id ? { ...i, read: true } : i)) }))
}

// ---------- pulses ----------

export function savePulse(rating: PulseRating, date: string, note?: string, meetingId?: string): void {
  setData((d) => ({
    ...d,
    pulses: [
      ...d.pulses.filter((p) => !(p.date === date && p.meetingId === meetingId)),
      { id: uid('pulse'), at: new Date().toISOString(), date, rating, note: note?.trim() || undefined, meetingId },
    ],
  }))
}

// ---------- people ----------

export function savePerson(p: Person): void {
  setData((d) => {
    const exists = d.people.some((x) => x.id === p.id)
    return { ...d, people: exists ? d.people.map((x) => (x.id === p.id ? p : x)) : [...d.people, p] }
  })
}

export function deletePerson(id: string): void {
  setData((d) => ({
    ...d,
    people: d.people.filter((p) => p.id !== id),
    meetings: d.meetings.map((m) => ({ ...m, attendeeIds: m.attendeeIds.filter((a) => a !== id) })),
  }))
}

export function addNote(personId: string, text: string): void {
  const t = text.trim()
  if (!t) return
  const now = new Date().toISOString()
  setData((d) => ({
    ...d,
    people: d.people.map((p) => (p.id === personId ? { ...p, notes: [...p.notes, { id: uid('note'), at: now, text: t }], lastContact: now } : p)),
  }))
}

export function markContacted(personId: string): void {
  const now = new Date().toISOString()
  setData((d) => ({ ...d, people: d.people.map((p) => (p.id === personId ? { ...p, lastContact: now } : p)) }))
}

// ---------- meetings ----------

export function saveMeeting(m: Meeting): void {
  setData((d) => {
    const exists = d.meetings.some((x) => x.id === m.id)
    return { ...d, meetings: exists ? d.meetings.map((x) => (x.id === m.id ? m : x)) : [...d.meetings, m] }
  })
}

export function deleteMeeting(id: string): void {
  setData((d) => ({ ...d, meetings: d.meetings.filter((m) => m.id !== id) }))
}

// ---------- sample circle ----------

export function loadSample(): void {
  const now = new Date()
  setData((d) => {
    const people = [...d.people.filter((p) => !p.sample), ...samplePeople(now)]
    const meetings = [...d.meetings.filter((m) => !m.sample), ...sampleMeetings(now)]
    const profile = d.profile.birth ? d.profile : { ...d.profile, birth: SAMPLE_BIRTH, sampleBirth: true, currentPlace: d.profile.currentPlace }
    return { ...d, people, meetings, profile }
  })
}

export function clearSample(): void {
  setData((d) => ({
    ...d,
    people: d.people.filter((p) => !p.sample),
    meetings: d.meetings.filter((m) => !m.sample),
    profile: d.profile.sampleBirth ? { ...d.profile, birth: undefined, sampleBirth: false } : d.profile,
  }))
}

export function hasSample(d: AppData): boolean {
  return d.people.some((p) => p.sample) || d.meetings.some((m) => m.sample) || Boolean(d.profile.sampleBirth)
}

// ---------- goals and reviews ----------

/** Returns an error message when the span is full, or null when added. */
export function addGoal(horizon: Horizon, title: string, target?: string): string | null {
  try {
    const goals = addGoalRule(getData().goals, horizon, title, target)
    setData((d) => ({ ...d, goals }))
    return null
  } catch (e) {
    return (e as Error).message
  }
}

export function setGoalStatus(id: string, status: Goal['status']): string | null {
  try {
    const g = getData().goals
    const goals = status === 'done' ? completeGoal(g, id) : status === 'archived' ? archiveGoal(g, id) : reopenGoal(g, id)
    setData((d) => ({ ...d, goals }))
    return null
  } catch (e) {
    return (e as Error).message
  }
}

export function saveReview(r: Omit<Review, 'id' | 'at'>): void {
  setData((d) => ({ ...d, reviews: [...d.reviews, { ...r, id: uid('review'), at: new Date().toISOString() }] }))
}

// ---------- chat ----------

let busy = false

export function isChatBusy(): boolean {
  return busy
}

/** Sends a message and adds GURU's answer. Uses the AI key if one is set, and falls back to the offline coach. */
export async function sendChat(text: string, opts: { navigate?: boolean } = {}): Promise<void> {
  const t = text.trim()
  if (!t || busy) return
  if (opts.navigate) go('#/chat')
  setData((d) => ({ ...d, chat: [...d.chat, makeMessage('user', t)].slice(-200) }))
  const data = getData()
  const offline = coachReply(t, data)
  const ai = data.settings.ai
  if (ai?.key && navigator.onLine) {
    busy = true
    setData((d) => ({ ...d }))
    try {
      const reply = await askAi(ai, data, t)
      setData((d) => ({
        ...d,
        chat: [...d.chat, makeMessage('guru', reply, { cards: offline.cards, replies: offline.replies, source: 'ai' })].slice(-200),
      }))
    } catch (e) {
      setData((d) => ({
        ...d,
        chat: [
          ...d.chat,
          makeMessage('guru', `${offline.text}\n\n(${(e as Error).message} This answer came from GURU's offline coach.)`, {
            cards: offline.cards,
            replies: offline.replies,
            source: 'offline',
          }),
        ].slice(-200),
      }))
    } finally {
      busy = false
      setData((d) => ({ ...d }))
    }
    return
  }
  setData((d) => ({
    ...d,
    chat: [...d.chat, makeMessage('guru', offline.text, { cards: offline.cards, replies: offline.replies, source: 'offline' })].slice(-200),
  }))
}

export function pushGuru(text: string, cards?: ChatCard[], replies?: string[]): void {
  setData((d) => ({ ...d, chat: [...d.chat, makeMessage('guru', text, { cards, replies, source: 'offline' })].slice(-200) }))
}

export function clearChat(): void {
  setData((d) => ({ ...d, chat: [] }))
}
