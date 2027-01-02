// The conversation: what a question does, what "Save" does, and the AI service that may word an answer.
// Words are kept in the conversation as typed. Nothing is saved before "Save".
import { useSyncExternalStore } from 'react'
import type { AppData, ChatMessage, Draft } from '../types'
import { uid } from '../engine/dates'
import { goTo, readRoute } from '../router'
import { readNow } from '../lib/now'
import { tell } from '../lib/tell'
import { formOf, toPatch } from '../screens/people/form'
import { addDate, addFollowUp, addGoal, addMeeting, addNote, updatePerson } from '../state/actions'
import { commit, failure, getData, type Saved } from '../state/store'
import { answer } from './answer'
import { cardAt, cardRef, draftState, retireDraft, settleDraft } from './cards'
import { contextOf, openDraft } from './context'
import { SERVICE_SECONDS, wantsService, type Why } from './service'
import type { Reply, Understood } from './types'
import { understand } from './understand'

/** The newest messages that are kept. */
export const KEEP_MESSAGES = 300

export const makeMessage = (from: ChatMessage['from'], text: string, at: Date, extra: Partial<ChatMessage> = {}): ChatMessage =>
  ({ id: uid('msg'), at: at.toISOString(), from, text, ...extra })

// ---------- what "Save" does ----------

function write(draft: Draft, data: AppData, now: Date): Saved<string> {
  switch (draft.kind) {
    case 'note': return addNote(draft.personId ?? null, draft.text, draft.again?.on ? draft.again.date : undefined)
    case 'follow-up': return addFollowUp(draft.personId ?? null, { text: draft.text, ...(draft.due ? { due: draft.due } : {}), ...(draft.at ? { at: draft.at } : {}) })
    case 'meeting': return addMeeting({ title: draft.title, start: draft.start, minutes: draft.minutes, attendeeIds: draft.personIds, ...(draft.place ? { place: draft.place } : {}) })
    case 'goal': return addGoal(draft.horizon, draft.title, undefined, draft.perWeek)
    case 'date': return addDate({ title: draft.title, calendar: draft.calendar, month: draft.month, day: draft.day, ...(draft.leap ? { leap: true } : {}), ...(draft.personId ? { personId: draft.personId } : {}) })
    case 'birthday': {
      const person = data.people.find(p => p.id === draft.personId)
      if (!person) return failure('gone')
      // The same patch the person's sheet makes, so that a birthday is never half written.
      const opened = formOf(person), mm = String(draft.month).padStart(2, '0'), dd = String(draft.day).padStart(2, '0')
      const saved = updatePerson(person.id, toPatch(opened, { ...opened, birthday: draft.year ? `${String(draft.year).padStart(4, '0')}-${mm}-${dd}` : `--${mm}-${dd}` }, now))
      return saved.ok ? { ...saved, value: person.id } : saved
    }
  }
}

/** What the "Save" of a draft card does. The card then says that it was saved; "Undo" of the result opens it again. */
export function saveDraft(ref: string): Saved<string> {
  const data = getData(), card = cardAt(data, ref)
  if (card?.type !== 'draft' || draftState(data, card) !== 'open') return failure('gone', 'This is not there any more.')
  const saved = write(card.draft, data, readNow())
  if (saved.ok) settleDraft(ref, saved.value)
  return saved
}

// ---------- the service ----------
// Which answer is being worded and why the last one was not, in memory only: a reload shows GURU's own answer as it stands.

interface Service { writing: string | null; why: { id: string; why: Why } | null }
let state: Service = { writing: null, why: null }
let running: AbortController | null = null
const listeners = new Set<() => void>()
function set(next: Partial<Service>) { state = { ...state, ...next }; listeners.forEach(l => l()) }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }

/** The message that a service is writing now, and the message that was answered by GURU itself and why. */
export const readService = (): Service => state
export const useService = (): Service => useSyncExternalStore(subscribe, readService, readService)

/** GURU's own answer stands at once. */
export function stopWriting(): void {
  running?.abort()
  running = null
  if (state.writing) set({ writing: null })
}

const LOST: Understood = { intent: 'lost', people: [], unknown: [], unsure: [] }
const DANGER: Understood = { intent: 'danger', topic: 'self', people: [], unknown: [], unsure: [] }
const SORRY: Reply = { text: 'I cannot answer this yet.', cards: [], replies: [], topic: LOST }

/** `answer` that never throws: what went wrong is logged and the answer is the one of `lost`. */
function answerOf(u: Understood, data: AppData, now: Date): Reply {
  try { return answer(u, data, now) } catch (error) {
    console.error(error)
    try { return answer(LOST, data, now) } catch { return SORRY }
  }
}

/** Asks the service for the answer of a message and puts its words there. GURU's own answer stays when the service fails. */
async function wordIt(id: string, line: string, u: Understood, reply: Reply, data: AppData, now: Date): Promise<void> {
  const controller = new AbortController()
  let late = false
  const timer = setTimeout(() => { late = true; controller.abort() }, SERVICE_SECONDS * 1000)
  running = controller
  set({ writing: id })
  try {
    const { askService } = await import('../services/aiProvider')
    if (controller.signal.aborted) return
    const result = await askService({ question: line, history: data.chat, understood: u, reply, data, now }, controller.signal)
    if (running !== controller) return
    if (result.ok) { replaceText(id, result.text, u); set({ writing: null }) }
    else if (result.why === 'danger') { replaceWith(id, answerOf(DANGER, getData(), now)); set({ writing: null }) }
    else set({ writing: null, why: result.why === 'aborted' ? (late ? { id, why: 'slow' } : null) : { id, why: result.why } })
  } catch (error) {
    if (running !== controller) return
    console.error(error)
    set({ writing: null, why: { id, why: 'offline' } })
  } finally {
    clearTimeout(timer)
    if (running === controller) running = null
  }
}

function replaceText(id: string, text: string, u: Understood): void {
  commit(d => {
    const message = d.chat.find(m => m.id === id)
    if (!message) return
    message.source = 'ai'
    if (u.intent === 'say') message.cards = message.cards?.map(card => card.type === 'words' ? { ...card, text } : card)
    else message.text = text
  })
}

function replaceWith(id: string, reply: Reply): void {
  commit(d => {
    const message = d.chat.find(m => m.id === id)
    if (message) Object.assign(message, { text: reply.text, cards: reply.cards, replies: reply.replies, topic: reply.topic, source: 'offline' })
  })
}

// ---------- a question ----------

/** The person whose page led here: `#/ask?about=linh`. */
const aboutNow = (): string | null => { const route = readRoute(); return route.name === 'ask' ? route.about : null }

/**
 * The one way a question gets in: the line, a starter, a next question, the sheet "What else GURU can do".
 * The question and its answer are one change. False when nothing was typed or nothing could be saved; the words stay where they were.
 */
export function send(text: string, about: string | null = aboutNow()): boolean {
  const line = text.trim()
  if (!line) return false
  stopWriting()
  const now = readNow(), before = getData()
  let u: Understood, reply: Reply
  try { u = understand(line, contextOf(before, now, about)); reply = answerOf(u, before, now) } catch (error) {
    console.error(error)
    u = LOST; reply = answerOf(LOST, before, now)
  }

  // What the answer asks of the draft that is still open happens first.
  let { text: said, cards, replies } = reply
  const open = reply.act ? openDraft(before) : null
  if (open && reply.act === 'save-draft') {
    const saved = saveDraft(cardRef(open.messageId, open.card))
    if (!saved.ok) { said = saved.message; cards = []; replies = [] }
  }
  const retire = open && reply.act === 'drop-draft' ? 'dropped' as const : open && reply.act === 'replace-draft' ? 'changed' as const : null

  const mine = makeMessage('user', line, now), theirs = makeMessage('guru', said, now, { cards, replies, topic: reply.topic, source: 'offline' })
  const kept = commit(d => {
    if (open && retire) retireDraft(d, cardRef(open.messageId, open.card), retire)
    d.chat = [...d.chat, mine, theirs].slice(-KEEP_MESSAGES)
  })
  if (!kept.ok) { tell(kept, ''); return false }

  if (about !== null && aboutNow() === about) goTo({ name: 'ask', about: null }, { replace: true })
  set({ why: null })
  const ai = getData().settings.ai
  if (ai && (ai.key || ai.baseUrl) && wantsService(u, reply) && (typeof navigator === 'undefined' || navigator.onLine !== false)) void wordIt(theirs.id, line, u, reply, before, now)
  return true
}

/** Clears the conversation and a question that is being answered. "Undo" of the result brings it back. */
export function clearChat(): Saved {
  stopWriting()
  set({ why: null })
  return commit(d => { d.chat = [] })
}
