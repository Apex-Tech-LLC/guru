// An AI service with the user's own key. Loaded only when there is a key, or while one is being checked.
// What leaves the phone is built by `promptFor` and nothing else: docs/leaf/ASK.md section 10.
import type { AiSettings, AppData, ChatMessage } from '../types'
import { parseIsoDate, isoDate } from '../engine/dates'
import { ROLE_LABEL, framingFor, guardText } from '../engine/framing'
import { firstName } from '../engine/names'
import { topicOf } from '../ask/context'
import { SERVICE_SECONDS, abilityOf, type Why } from '../ask/service'
import type { Reply, Understood } from '../ask/types'
import { formatOf } from '../lib/format'
import { dayReading } from '../reading/day'
import { personReading } from '../reading/people'
import { validDay } from '../state/store'
import { updateSettings } from '../state/actions'

/**
 * Every model we ask for, best first. The first one that answers to a key is the one that key uses.
 * Looked at on 31 December 2026 on aistudio.google.com/docs/models and /docs/deprecations, developers.openai.com/api/docs/models and /docs/deprecations.
 * `paid`: the service does not give it to a free key.
 */
export const MODELS: readonly { kind: AiSettings['kind']; id: string; paid?: true }[] = [
  { kind: 'gemini', id: 'gemini-4-carbon', paid: true },
  { kind: 'gemini', id: 'gemini-helium' },
  { kind: 'gemini', id: 'gemini-flash-latest' },
  { kind: 'openai', id: 'gpt-6.3-astra' },
  { kind: 'openai', id: 'gpt-6.2-sol' },
  { kind: 'openai', id: 'gpt-6-luna' },
]
const GOOGLE = 'https://generativelanguage.googleapis.com/v1beta/models'
const OPENAI = 'https://api.openai.com/v1'
const CHECK_SECONDS = 15

export type Service = Pick<AiSettings, 'kind' | 'key' | 'baseUrl'>
/** One that has its own address is "Other": its models are not ours to know. */
const isOther = (ai: Service) => ai.kind === 'openai' && !!ai.baseUrl

// ---------- what leaves the phone ----------

export interface Turn { role: 'user' | 'assistant'; text: string }
export interface Prompt { system: string; turns: Turn[] }
export interface Question { question: string; history: ChatMessage[]; understood: Understood; reply: Reply; data: AppData; now: Date }

const SAYS: readonly string[] = ['say']
const fixed = (message: ChatMessage): boolean => {
  const topic = topicOf(message)
  return !!topic && ['danger', 'health'].includes(abilityOf(topic))
}

/** The last eight messages, without anything about danger or health, and without the question that led to it. */
function historyOf(messages: ChatMessage[]): Turn[] {
  const kept = messages.filter((m, i) => !fixed(m) && !(m.from === 'user' && messages[i + 1] && fixed(messages[i + 1]))).slice(-8)
  const turns: Turn[] = []
  for (const m of kept) {
    const role = m.from === 'user' ? 'user' : 'assistant', last = turns[turns.length - 1]
    if (!m.text.trim()) continue
    if (last?.role === role) last.text += `\n\n${m.text}`
    else if (turns.length || role === 'user') turns.push({ role, text: m.text })
  }
  return turns
}

/** The strictest way to speak about the people of a question. */
const framingOf = (data: AppData, ids: string[]) => ids.some(id => framingFor(data.people.find(p => p.id === id)?.role) === 'workplace') ? 'workplace' as const : 'platonic' as const

const DANGER = 'When somebody may be in danger or may hurt themselves, answer with the one word DANGER and nothing else.'
const RULES = [
  'You are GURU, a calm and practical guide for days, hours and people.',
  'Answer the question in at most 80 words of plain English, without lists.',
  'Use only what stands below, and say so when something is not known.',
  'Never say what somebody else thinks or feels. Say nothing about the future as if it were certain.',
  'Say nothing about the law, taxes, what to buy or illness.',
  'About people from work, say nothing about love or romance.',
  'Use "they" for a person, unless a pronoun is given below.',
  DANGER,
]
const WRITE_RULES = [
  'You are GURU. Write only the message that the user can send, in at most 60 words of plain English, in the user\'s own voice.',
  'Write no greeting to GURU and no explanation. Use only what stands below.',
  'Say nothing about what somebody else thinks or feels. About people from work, say nothing about love or romance.',
  'Use "they" for a person, unless a pronoun is given below.',
  DANGER,
]

/** Everything that is sent, as text: what the service is told and the conversation. A test reads this to see what leaves the phone. */
export function promptFor({ question, history, understood, reply, data, now }: Question): Prompt {
  const f = formatOf(data.settings), write = SAYS.includes(abilityOf(understood))
  const astro = data.settings.readingStyle === 'astro'
  const lines = [`Today is ${f.day(now, { weekday: true, year: true })}, ${f.time(now)}.`]
  if (data.profile.name.trim()) lines.push(`The user's first name is ${firstName(data.profile.name)}.`)
  lines.push(`GURU's own answer to this question: ${reply.text}`)

  const asked = validDay(understood.when?.from) ? understood.when!.from : isoDate(now), read = dayReading(data, parseIsoDate(asked), now)
  const day = parseIsoDate(asked)
  if (read.basis !== 'none') lines.push(`${f.day(day, { weekday: true })} is a ${read.kind?.toLowerCase()}.`)
  const hours = read.windows.filter(w => asked !== isoDate(now) || w.state !== 'past')
  for (const w of hours) lines.push(w.kind === 'careful' ? `Careful hour, ${w.when}: ${w.title}` : `${w.kind === 'best' ? 'Best' : 'Good'} hour, ${w.when}, for ${w.title}`)
  for (const m of read.meetings) lines.push(`Meeting on ${f.day(day, { weekday: true })}: ${m.title}, ${f.range(m.start, m.end)}`)

  const ids = [...new Set([...understood.people, ...reply.topic.people])].filter(id => data.people.some(p => p.id === id))
  for (const id of ids) {
    const p = data.people.find(x => x.id === id)!, r = personReading(data, id, now)
    lines.push(`Person: ${p.name}, ${ROLE_LABEL[p.role]}.${p.pronoun ? ` Pronoun: ${p.pronoun}.` : ''}`)
    // For a message the answer goes to that person, so everything the user wrote about them stays here.
    for (const row of r?.rows ?? []) if (!write || !row.id.startsWith('manual-')) lines.push(`How to work with ${firstName(p.name)}: ${row.title}. ${row.text}`)
    if (r?.keep) lines.push(r.keep)
    if (write) continue
    for (const note of p.notes.slice(-5)) lines.push(`The user's note about ${firstName(p.name)}: ${note.text}`)
    for (const item of p.followUps.filter(x => !x.doneAt).slice(0, 5)) lines.push(`Open with ${firstName(p.name)}: ${item.text}`)
  }
  // An answer about the user's own chart names its signs, so the service may as well.
  const rules = (write ? WRITE_RULES : RULES).concat(write || astro || abilityOf(understood) === 'charts' ? [] : ['Use no words from astrology.'])
  return { system: `${rules.join('\n')}\n\n${lines.join('\n')}`, turns: [...historyOf(history), { role: 'user', text: question }] }
}

/** The answer of a service as GURU shows it: no Markdown, and nothing that a person from work may not be told. Null when nothing is left. */
export function plainText(text: string): string {
  return text
    .replace(/```\w*\n?/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]{0,3}>[ \t]?/gm, '')
    .replace(/^[ \t]*(?:[-*+•]|\d+[.)])[ \t]+/gm, '')
    .replace(/(?<!\w)_{1,2}(?=\S)([^_\n]+?)(?<=\S)_{1,2}(?!\w)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/~~/g, '')
    .replace(/\*+/g, '')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}
export function cleanAnswer(raw: string, { understood, reply, data }: Pick<Question, 'understood' | 'reply' | 'data'>): { ok: true; text: string } | { ok: false; why: 'danger' | 'empty' } {
  if (/\bDANGER\b/.test(raw)) return { ok: false, why: 'danger' }
  const text = plainText(raw)
  if (!text) return { ok: false, why: 'empty' }
  const ids = [...new Set([...understood.people, ...reply.topic.people])]
  return { ok: true, text: guardText(text, framingOf(data, ids)) }
}

// ---------- one request to each kind of service ----------

/** The request for one model. The key goes into a header, never into an address. No `temperature`, `top_p` or `top_k`, and little thinking, unless `plain`. */
export function requestFor(ai: Service, model: string, { system, turns }: Prompt, plain = false): { url: string; init: RequestInit } {
  if (ai.kind === 'gemini') return {
    url: `${GOOGLE}/${encodeURIComponent(model)}:generateContent`,
    init: {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': ai.key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: turns.map(t => ({ role: t.role === 'user' ? 'user' : 'model', parts: [{ text: t.text }] })),
        ...(plain ? {} : { generationConfig: { thinkingConfig: { thinkingLevel: 'low' } } }),
      }),
    },
  }
  const other = isOther(ai)
  return {
    url: `${(other ? ai.baseUrl! : OPENAI).replace(/\/+$/, '')}/chat/completions`,
    init: {
      method: 'POST', headers: { 'content-type': 'application/json', ...(ai.key ? { authorization: `Bearer ${ai.key}` } : {}) },
      body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, ...turns.map(t => ({ role: t.role, content: t.text }))], ...(other || plain ? {} : { reasoning_effort: 'low' }) }),
    },
  }
}

type Outcome =
  | { kind: 'ok'; text: string }
  | { kind: 'key' }
  /** This key may not use this model: the next one is tried. `status` 404 is a model that is gone, 429 one that has no room now */
  | { kind: 'skip'; status: number }
  | { kind: 'down' | 'slow' | 'offline' | 'aborted' }

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false

async function reads(ai: Service, response: Response): Promise<string> {
  const body = await response.json().catch(() => null) as Record<string, unknown> | null
  if (ai.kind === 'gemini') {
    const parts = ((body?.candidates as { content?: { parts?: { text?: unknown; thought?: unknown }[] } }[] | undefined)?.[0]?.content?.parts ?? [])
    return parts.filter(p => !p.thought).map(p => typeof p.text === 'string' ? p.text : '').join('')
  }
  const content = (body?.choices as { message?: { content?: unknown } }[] | undefined)?.[0]?.message?.content
  return typeof content === 'string' ? content : ''
}

async function wrongKey(ai: Service, response: Response): Promise<boolean> {
  if (ai.kind === 'openai') return response.status === 401
  if (response.status !== 400) return false
  return /API_KEY_INVALID/.test(await response.text().catch(() => ''))
}

/** One model, with a limit of time. Stopping it from outside ends it as well. */
async function once(ai: Service, model: string, prompt: Prompt, signal: AbortSignal | undefined, seconds: number): Promise<Outcome> {
  const inner = new AbortController()
  let timedOut = false
  const stop = () => inner.abort()
  signal?.addEventListener('abort', stop)
  const timer = setTimeout(() => { timedOut = true; inner.abort() }, seconds * 1000)
  try {
    if (signal?.aborted) return { kind: 'aborted' }
    const ask = (plain: boolean) => { const { url, init } = requestFor(ai, model, prompt, plain); return fetch(url, { ...init, signal: inner.signal }) }
    let response = await ask(false)
    if (response.ok) return { kind: 'ok', text: await reads(ai, response) }
    if (await wrongKey(ai, response)) return { kind: 'key' }
    // A model that does not know how to think only a little says 400. It is asked once more without that.
    if (response.status === 400 && !isOther(ai)) {
      response = await ask(true)
      if (response.ok) return { kind: 'ok', text: await reads(ai, response) }
    }
    return [400, 403, 404, 429].includes(response.status) ? { kind: 'skip', status: response.status } : { kind: 'down' }
  } catch {
    return timedOut ? { kind: 'slow' } : signal?.aborted ? { kind: 'aborted' } : offline() ? { kind: 'offline' } : { kind: 'down' }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
  }
}

// ---------- checking a key ----------

/** Why a key was not saved. `model`: a service of its own does not know the model that was typed. */
export type KeyProblem = 'key' | 'offline' | 'down' | 'none' | 'model'

/** Asks the models one after the other for one word and keeps the first that answers. */
export async function checkKey(ai: AiSettings, signal?: AbortSignal): Promise<{ ok: true; model: string } | { ok: false; why: KeyProblem }> {
  const other = isOther(ai), models = other ? [ai.model] : MODELS.filter(m => m.kind === ai.kind).map(m => m.id)
  const prompt: Prompt = { system: 'Answer with one word.', turns: [{ role: 'user', text: 'Say ok.' }] }
  for (const model of models) {
    const result = await once(ai, model, prompt, signal, CHECK_SECONDS)
    if (result.kind === 'ok') return { ok: true, model }
    if (result.kind === 'key') return { ok: false, why: 'key' }
    if (result.kind === 'offline') return { ok: false, why: 'offline' }
    if (result.kind === 'down' || result.kind === 'slow' || result.kind === 'aborted') return { ok: false, why: 'down' }
  }
  return { ok: false, why: other ? 'model' : 'none' }
}

// ---------- asking ----------

export type Answered = { ok: true; text: string } | { ok: false; why: Why | 'danger' | 'aborted' }
const WHY: Record<'down' | 'slow' | 'offline', Why> = { down: 'offline', slow: 'slow', offline: 'offline' }

/** Asks the service. When the saved model is gone, the key is checked again once, the model that answers is saved, and the question is asked again. */
export async function askService(question: Question, signal: AbortSignal): Promise<Answered> {
  const ai = question.data.settings.ai
  if (!ai?.key && !(ai && ai.baseUrl)) return { ok: false, why: 'key' }
  const prompt = promptFor(question)
  let model = ai.model, result = await once(ai, model, prompt, signal, SERVICE_SECONDS)
  if (result.kind === 'skip' && result.status === 404 && !isOther(ai)) {
    const checked = await checkKey(ai, signal)
    if (checked.ok) {
      model = checked.model
      updateSettings({ ai: { model } })
      result = await once(ai, model, prompt, signal, SERVICE_SECONDS)
    }
  }
  switch (result.kind) {
    case 'ok': {
      const clean = cleanAnswer(result.text, question)
      return clean.ok ? clean : { ok: false, why: clean.why }
    }
    case 'key': return { ok: false, why: 'key' }
    case 'skip': return { ok: false, why: result.status === 429 ? 'limit' : 'empty' }
    case 'aborted': return { ok: false, why: 'aborted' }
    default: return { ok: false, why: WHY[result.kind] }
  }
}
