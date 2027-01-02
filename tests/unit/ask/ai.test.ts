// The AI service: the exact request of each kind, what leaves the phone, what comes back, and every way it can fail. The service is a fake `fetch`.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppData, ChatMessage } from '../../../src/types'
import type { Reply, Understood } from '../../../src/ask/types'
import { MemoryStorage, fakePerson } from '../data/helpers'

const NOW = new Date('2027-01-07T09:00:00')
const KEY = 'made-up-key-7Kd2'
const PHONE = '+1 555 010 4477', EMAIL = 'dana@example.test', BIRTH = '1988-05-04', HOME = '12 Made-up Street'

beforeEach(() => { vi.resetModules(); vi.stubGlobal('localStorage', new MemoryStorage()) })
afterEach(() => vi.unstubAllGlobals())

async function load() {
  const provider = await import('../../../src/services/aiProvider'), store = await import('../../../src/state/store')
  return { ...provider, store }
}

/** Sam's whole data: two people, notes about both, a phone, an address, a birthday, and a key that must never leave. */
function sam(): AppData {
  return {
    ...JSON.parse(JSON.stringify({ version: 2, rev: 0, profile: { name: 'Sam Example' }, people: [], meetings: [], goals: [], reviews: [], pulses: [], inbox: [], chat: [], dates: [], notes: [], reminders: [] })),
    settings: { readingStyle: 'plain', tradition: 'western', clock: '12', waking: [7, 22], workdays: [1, 2, 3, 4, 5], workHours: [9, 17], lunar: false, calendarApp: 'ask', remindBefore: 30, morning: { on: false, kinds: [] }, seen: {}, ai: { kind: 'gemini', key: KEY, model: 'gemini-flash-latest' } },
    people: [
      { ...fakePerson('dana'), name: 'Dana Example', role: 'boss', phone: PHONE, email: EMAIL, birth: { date: BIRTH }, birthSource: HOME, notes: [{ id: 'n1', at: '2027-01-02T10:00:00.000Z', text: 'Prefers a short message in the morning', kind: 'note' }], followUps: [{ id: 'f1', text: 'Send the budget sheet', createdAt: '2027-01-01T10:00:00.000Z' }] },
      { ...fakePerson('linh'), name: 'Linh Example', role: 'friend', notes: [{ id: 'n2', at: '2027-01-02T10:00:00.000Z', text: 'Moving flats in the spring', kind: 'note' }], followUps: [{ id: 'f2', text: 'Return the ladder', createdAt: '2027-01-01T10:00:00.000Z' }] },
    ],
  } as AppData
}
const u = (intent: Understood['intent'], extra: Partial<Understood> = {}): Understood => ({ intent, people: [], unknown: [], unsure: [], ...extra })
const reply = (text: string, topic: Understood): Reply => ({ text, cards: [], replies: [], topic })
const said = (from: ChatMessage['from'], text: string, extra: Partial<ChatMessage> = {}): ChatMessage => ({ id: `m${Math.random()}`, at: '2027-01-06T10:00:00.000Z', from, text, ...extra })

describe('the request', () => {
  it('asks Google with the key in a header, low thinking and nothing else to tune', async () => {
    const { requestFor } = await load()
    const { url, init } = requestFor({ kind: 'gemini', key: KEY }, 'gemini-helium', { system: 'Rules', turns: [{ role: 'user', text: 'Hi' }, { role: 'assistant', text: 'Hello' }, { role: 'user', text: 'When?' }] })
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-helium:generateContent')
    expect(url).not.toContain(KEY)
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'content-type': 'application/json', 'x-goog-api-key': KEY })
    expect(JSON.parse(init.body as string)).toEqual({
      systemInstruction: { parts: [{ text: 'Rules' }] },
      contents: [{ role: 'user', parts: [{ text: 'Hi' }] }, { role: 'model', parts: [{ text: 'Hello' }] }, { role: 'user', parts: [{ text: 'When?' }] }],
      generationConfig: { thinkingConfig: { thinkingLevel: 'low' } },
    })
  })

  it('asks OpenAI with a bearer header and low reasoning', async () => {
    const { requestFor } = await load()
    const { url, init } = requestFor({ kind: 'openai', key: KEY }, 'gpt-6.2-sol', { system: 'Rules', turns: [{ role: 'user', text: 'When?' }] })
    expect(url).toBe('https://api.openai.com/v1/chat/completions')
    expect(init.headers).toEqual({ 'content-type': 'application/json', authorization: `Bearer ${KEY}` })
    expect(JSON.parse(init.body as string)).toEqual({ model: 'gpt-6.2-sol', messages: [{ role: 'system', content: 'Rules' }, { role: 'user', content: 'When?' }], reasoning_effort: 'low' })
  })

  it('asks another service at its own address, without reasoning, and without a header when it has no key', async () => {
    const { requestFor } = await load()
    const prompt = { system: 'Rules', turns: [{ role: 'user' as const, text: 'When?' }] }
    const withKey = requestFor({ kind: 'openai', key: KEY, baseUrl: 'https://ai.example.test/v1/' }, 'house-model', prompt)
    expect(withKey.url).toBe('https://ai.example.test/v1/chat/completions')
    expect(JSON.parse(withKey.init.body as string)).not.toHaveProperty('reasoning_effort')
    const open = requestFor({ kind: 'openai', key: '', baseUrl: 'http://localhost:11434/v1' }, 'house-model', prompt)
    expect(open.url).toBe('http://localhost:11434/v1/chat/completions')
    expect(open.init.headers).toEqual({ 'content-type': 'application/json' })
    for (const { init } of [withKey, open]) for (const knob of ['temperature', 'top_p', 'top_k']) expect(init.body as string).not.toContain(knob)
  })

  it('lists its models best first, Google before OpenAI', async () => {
    const { MODELS } = await load()
    expect(MODELS.map(m => m.id)).toEqual(['gemini-4-carbon', 'gemini-helium', 'gemini-flash-latest', 'gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6-luna'])
    expect(MODELS[0].paid).toBe(true)
  })
})

describe('what leaves the phone', () => {
  const send = async (question: string, understood: Understood, text: string, history: ChatMessage[] = [], data = sam()) => {
    const { promptFor } = await load()
    const prompt = promptFor({ question, history, understood, reply: reply(text, understood), data, now: NOW })
    return { prompt, all: JSON.stringify(prompt) }
  }
  const never = (all: string) => { for (const secret of [PHONE, EMAIL, BIRTH, HOME, KEY, 'Example Street']) expect(all, secret).not.toContain(secret) }

  it('a question about Dana carries Dana and her notes, never her phone, address or birthday, and nothing about Linh', async () => {
    const { prompt, all } = await send('How do I ask Dana for more budget?', u('person', { people: ['dana'] }), 'Ask her in the morning.')
    expect(prompt.system).toContain('Dana Example')
    expect(prompt.system).toContain('Prefers a short message in the morning')
    expect(prompt.system).toContain('Send the budget sheet')
    expect(prompt.system).toContain('Sam')
    expect(prompt.system).toContain('Ask her in the morning.')
    never(all)
    for (const other of ['Linh', 'Moving flats', 'Return the ladder']) expect(all, other).not.toContain(other)
    expect(prompt.turns.at(-1)).toEqual({ role: 'user', text: 'How do I ask Dana for more budget?' })
  })

  it('a question about a day names the day and the meetings on it, and nobody else', async () => {
    const data = sam()
    data.meetings.push({ id: 'm1', title: 'Budget review', start: '2027-01-08T15:00:00.000Z', minutes: 30, attendeeIds: ['dana'] })
    const { prompt, all } = await send('How is Friday?', u('day', { when: { kind: 'day', from: '2027-01-08', to: '2027-01-08' } }), 'A steady day.', [], data)
    expect(prompt.system).toContain('Budget review')
    never(all)
    expect(all).not.toContain('Dana Example')
    expect(all).not.toContain('Prefers a short message')
  })

  it('words to send carry the person but nothing the user wrote about them and nothing that is open', async () => {
    const data = sam()
    data.people[0].manual = ['Gets loud when a date slips']
    const own = await send('How do I ask Dana for more budget?', u('person', { people: ['dana'] }), 'Ask early.', [], data)
    expect(own.all, 'an answer for the user knows it').toContain('Gets loud when a date slips')
    const { prompt, all } = await send('Tell Dana I will be late', u('say', { people: ['dana'], message: 'late' }), 'I will be late.', [], data)
    expect(prompt.system).toContain('Dana Example')
    expect(prompt.system).toContain('How to work with Dana')
    expect(all).not.toContain('Gets loud when a date slips')
    expect(all).not.toContain('Prefers a short message')
    expect(all).not.toContain('Send the budget sheet')
    never(all)
  })

  it('tells the service to say DANGER in every case, and keeps words from astrology to questions about the own chart', async () => {
    const day = (await send('How is today?', u('day'), 'A steady day.')).prompt.system, chart = (await send('What is my sun sign?', u('charts', { topic: 'western' }), 'Your sun is in Gemini.')).prompt.system
    const words = (await send('Tell Dana goodbye', u('say', { people: ['dana'] }), 'Goodbye.')).prompt.system
    for (const system of [day, chart, words]) expect(system).toContain('answer with the one word DANGER')
    expect(day).toContain('Use no words from astrology.')
    expect(chart).not.toContain('Use no words from astrology.')
  })

  it('carries the last eight messages, and nothing said about danger or health after a conversation about it', async () => {
    const danger = u('danger', { people: [] }), health = u('health')
    const history = [
      said('user', 'I want to hurt myself'), said('guru', 'Please call 988. Secret danger words.', { topic: danger }),
      said('user', 'my chest hurts'), said('guru', 'See a doctor. Secret health words.', { topic: health }),
      ...Array.from({ length: 6 }, (_, i) => [said('user', `question ${i}`), said('guru', `answer ${i}`, { topic: u('day') })]).flat(),
    ]
    const { prompt, all } = await send('And Monday?', u('day'), 'A fine day.', history)
    for (const leaked of ['hurt myself', 'Secret danger', 'chest hurts', 'Secret health']) expect(all, leaked).not.toContain(leaked)
    expect(prompt.turns.length).toBeLessThanOrEqual(9)
    expect(prompt.turns[0].role).toBe('user')
    expect(prompt.turns.at(-1)).toEqual({ role: 'user', text: 'And Monday?' })
    expect(all).toContain('answer 5')
    expect(all).not.toContain('question 0')
    for (const [i, turn] of prompt.turns.entries()) if (i) expect(turn.role, 'turns alternate').not.toBe(prompt.turns[i - 1].role)
  })
})

describe('what comes back', () => {
  const back = async (raw: string, understood = u('person', { people: ['dana'] }), data = sam()) => (await load()).cleanAnswer(raw, { understood, reply: reply('', understood), data })

  it('loses Markdown', async () => {
    const out = await back('## Plan\n**Ask** her *early*.\n\n- first `thing`\n- [a link](https://example.test)\n')
    expect(out).toEqual({ ok: true, text: 'Plan\nAsk her early.\n\nfirst thing\na link' })
  })
  it('is nothing when nothing is left', async () => { expect(await back(' \n ** \n')).toEqual({ ok: false, why: 'empty' }); expect(await back('')).toEqual({ ok: false, why: 'empty' }) })
  it('is danger when the service says so', async () => { expect(await back('DANGER')).toEqual({ ok: false, why: 'danger' }) })
  it('keeps a romantic sentence about a boss out', async () => {
    const out = await back('Dana probably loves you and you two are soulmates. Ask on Tuesday.')
    expect(out.ok && out.text).toBeTruthy()
    const { hasRomanceWording } = await import('../../../src/engine/framing')
    expect(out.ok && hasRomanceWording(out.text)).toBe(false)
  })
})

describe('asking', () => {
  const ok = (text: string, kind: 'gemini' | 'openai' = 'gemini') => new Response(JSON.stringify(kind === 'gemini' ? { candidates: [{ content: { parts: [{ text }] } }] } : { choices: [{ message: { content: text } }] }))
  const status = (code: number, body = '{}') => new Response(body, { status: code })
  const ask = async (fake: ReturnType<typeof vi.fn>, data = sam(), signal = new AbortController().signal) => {
    vi.stubGlobal('fetch', fake)
    const { askService, store } = await load()
    store.commit(d => { Object.assign(d, { settings: data.settings }) })
    const understood = u('person', { people: ['dana'] })
    return askService({ question: 'How is Dana?', history: [], understood, reply: reply('Fine.', understood), data: store.getData(), now: NOW }, signal)
  }

  it('returns the words of the service', async () => {
    const fake = vi.fn().mockResolvedValue(ok('Ask her early.'))
    expect(await ask(fake)).toEqual({ ok: true, text: 'Ask her early.' })
    expect(fake).toHaveBeenCalledTimes(1)
    expect(String(fake.mock.calls[0][0])).not.toContain(KEY)
  })
  it('reads an OpenAI answer', async () => {
    const data = sam(); data.settings.ai = { kind: 'openai', key: KEY, model: 'gpt-6.2-sol' }
    expect(await ask(vi.fn().mockResolvedValue(ok('Ask her early.', 'openai')), data)).toEqual({ ok: true, text: 'Ask her early.' })
  })
  it.each([
    ['a service that is down', () => status(503), 'offline'],
    ['no room now', () => status(429), 'limit'],
    ['a wrong key', () => status(400, '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}'), 'key'],
    ['no words', () => ok('  '), 'empty'],
  ] as const)('says why for %s', async (_, response, why) => { expect(await ask(vi.fn().mockImplementation(async () => response()))).toEqual({ ok: false, why }) })
  it('asks the same model once more, without "think a little", when the model does not know that', async () => {
    const fake = vi.fn().mockResolvedValueOnce(status(400, '{"error":{"message":"Thinking level is not supported for this model."}}')).mockResolvedValueOnce(ok('Ask her early.'))
    expect(await ask(fake)).toEqual({ ok: true, text: 'Ask her early.' })
    const [first, second] = fake.mock.calls.map(call => ({ url: String(call[0]), body: JSON.parse((call[1] as RequestInit).body as string) }))
    expect(second.url).toBe(first.url)
    expect(first.body).toHaveProperty('generationConfig')
    expect(second.body).toEqual({ systemInstruction: first.body.systemInstruction, contents: first.body.contents })
    const no = vi.fn().mockImplementation(async () => status(400))
    expect(await ask(no)).toEqual({ ok: false, why: 'empty' })
    expect(no).toHaveBeenCalledTimes(2)
  })
  it('falls back to "danger" so that GURU gives its own answer', async () => { expect(await ask(vi.fn().mockResolvedValue(ok('DANGER')))).toEqual({ ok: false, why: 'danger' }) })
  it('is too slow after twenty seconds', async () => {
    await load()
    vi.useFakeTimers()
    try {
      const fake = vi.fn((_: unknown, init: RequestInit) => new Promise((_, reject) => init.signal!.addEventListener('abort', () => reject(new DOMException('', 'AbortError')))))
      const pending = ask(fake as never)
      await vi.advanceTimersByTimeAsync(20_001)
      expect(await pending).toEqual({ ok: false, why: 'slow' })
    } finally { vi.useRealTimers() }
  })
  it('stops when it is stopped', async () => {
    const stop = new AbortController()
    const fake = vi.fn((_: unknown, init: RequestInit) => new Promise((_, reject) => init.signal!.addEventListener('abort', () => reject(new DOMException('', 'AbortError')))))
    const pending = ask(fake as never, sam(), stop.signal)
    await vi.waitFor(() => expect(fake).toHaveBeenCalled())
    stop.abort()
    expect(await pending).toEqual({ ok: false, why: 'aborted' })
  })
  it('checks the key again when the saved model is gone, saves the model that answers and asks once more', async () => {
    const calls: string[] = []
    const fake = vi.fn(async (url: string) => {
      calls.push(url)
      return url.includes('gemini-flash-latest') ? status(404) : url.includes('gemini-4-carbon') ? status(403) : ok('Ask her early.')
    })
    vi.stubGlobal('fetch', fake)
    const { askService, store } = await load()
    const data = sam()
    store.commit(d => { Object.assign(d, { settings: data.settings }) })
    const understood = u('person', { people: ['dana'] })
    const out = await askService({ question: 'How is Dana?', history: [], understood, reply: reply('Fine.', understood), data: store.getData(), now: NOW }, new AbortController().signal)
    expect(out).toEqual({ ok: true, text: 'Ask her early.' })
    expect(store.getData().settings.ai?.model).toBe('gemini-helium')
    expect(calls.filter(url => url.includes('gemini-helium')).length).toBe(2)
  })
})

describe('checking a key', () => {
  const ok = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }))
  const status = (code: number, body = '{}') => new Response(body, { status: code })
  const check = async (fake: ReturnType<typeof vi.fn>, ai: { kind: 'gemini' | 'openai'; key: string; model: string; baseUrl?: string } = { kind: 'gemini', key: KEY, model: '' }) => {
    vi.stubGlobal('fetch', fake)
    return (await load()).checkKey(ai)
  }

  it('keeps the first model that answers', async () => {
    const fake = vi.fn().mockResolvedValueOnce(status(403)).mockResolvedValueOnce(ok())
    expect(await check(fake)).toEqual({ ok: true, model: 'gemini-helium' })
    expect(fake).toHaveBeenCalledTimes(2)
  })
  it('goes on after a 404 and after a 429', async () => {
    const fake = vi.fn().mockResolvedValueOnce(status(404)).mockResolvedValueOnce(status(429)).mockResolvedValueOnce(ok())
    expect(await check(fake)).toEqual({ ok: true, model: 'gemini-flash-latest' })
  })
  it('stops at a wrong Google key', async () => {
    const fake = vi.fn().mockResolvedValue(status(400, '{"error":{"status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}'))
    expect(await check(fake)).toEqual({ ok: false, why: 'key' })
    expect(fake).toHaveBeenCalledTimes(1)
  })
  it('stops at a wrong OpenAI key', async () => {
    const fake = vi.fn().mockResolvedValue(status(401))
    expect(await check(fake, { kind: 'openai', key: KEY, model: '' })).toEqual({ ok: false, why: 'key' })
    expect(fake).toHaveBeenCalledTimes(1)
  })
  it('knows a key that no model answers to', async () => {
    const fake = vi.fn().mockResolvedValue(status(403))
    expect(await check(fake)).toEqual({ ok: false, why: 'none' })
    expect(fake).toHaveBeenCalledTimes(3)
  })
  it('knows a service that is down, and no internet', async () => {
    expect(await check(vi.fn().mockResolvedValue(status(500)))).toEqual({ ok: false, why: 'down' })
    vi.stubGlobal('navigator', { onLine: false })
    expect(await check(vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))).toEqual({ ok: false, why: 'offline' })
  })
  it('asks another service for the one model that was typed', async () => {
    const fake = vi.fn().mockResolvedValue(status(404))
    expect(await check(fake, { kind: 'openai', key: '', model: 'house-model', baseUrl: 'https://ai.example.test/v1' })).toEqual({ ok: false, why: 'model' })
    expect(fake).toHaveBeenCalledTimes(1)
    const good = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] })))
    expect(await check(good, { kind: 'openai', key: '', model: 'house-model', baseUrl: 'https://ai.example.test/v1' })).toEqual({ ok: true, model: 'house-model' })
  })
  it('gives up on a model after fifteen seconds', async () => {
    await load()
    vi.useFakeTimers()
    try {
      const fake = vi.fn((_: unknown, init: RequestInit) => new Promise((_, reject) => init.signal!.addEventListener('abort', () => reject(new DOMException('', 'AbortError')))))
      const pending = check(fake as never)
      await vi.advanceTimersByTimeAsync(15_001)
      expect(await pending).toEqual({ ok: false, why: 'down' })
    } finally { vi.useRealTimers() }
  })
})
