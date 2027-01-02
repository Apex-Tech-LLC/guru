// What a question does: one change, what an answer asks of a draft, what "Save" writes, and the service that words an answer.
// `understand` and `answer` are my own replies here, so that this file does not depend on how well GURU reads.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatCard, Draft } from '../../../src/types'
import type { Reply, Understood } from '../../../src/ask/types'
import { MemoryStorage, fakePerson } from '../data/helpers'

const hooks = vi.hoisted(() => ({ understand: vi.fn(), answer: vi.fn(), askService: vi.fn() }))
vi.mock('../../../src/ask/understand', () => ({ understand: hooks.understand }))
vi.mock('../../../src/ask/answer', () => ({ answer: hooks.answer }))
vi.mock('../../../src/services/aiProvider', () => ({ askService: hooks.askService }))

const NOW = new Date('2027-01-07T09:00:00')
const u = (intent: Understood['intent'] = 'day', extra: Partial<Understood> = {}): Understood => ({ intent, people: [], unknown: [], unsure: [], ...extra })
const reply = (text = 'A steady day.', extra: Partial<Reply> = {}): Reply => ({ text, cards: [], replies: ['How is Monday?'], topic: u(), ...extra })

let storage: MemoryStorage
beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  storage = new MemoryStorage()
  vi.stubGlobal('localStorage', storage)
  hooks.understand.mockReset().mockImplementation(() => u())
  hooks.answer.mockReset().mockImplementation(() => reply())
  hooks.askService.mockReset()
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

async function setup(draft?: Draft, state: 'open' | 'saved' = 'open') {
  const store = await import('../../../src/state/store'), chat = await import('../../../src/ask/chat'), cards = await import('../../../src/ask/cards')
  store.commit(d => {
    d.people.push({ ...fakePerson('ari'), name: 'Ari Example', birth: undefined } as never, fakePerson('bo'))
    if (draft) d.chat.push({ id: 'msg_1', at: NOW.toISOString(), from: 'guru', text: 'Like this?', cards: [{ type: 'draft', draft, state }], topic: u('note') })
  })
  const card = () => cards.cardAt(store.getData(), 'msg_1.0') as Extract<ChatCard, { type: 'draft' }>
  return { store, chat, cards, card, data: () => store.getData(), state: () => cards.draftState(store.getData(), card()) }
}

describe('one question', () => {
  it('stores the question and its answer in one change', async () => {
    hooks.answer.mockReturnValue(reply('Fine.', { cards: [{ type: 'day', date: '2027-01-07', level: 3, text: 'Strong' }], topic: u('day', { people: ['ari'] }) }))
    const { store, chat, data } = await setup(), rev = data().rev
    expect(chat.send('  How is today?  ', null)).toBe(true)
    expect(data().rev).toBe(rev + 1)
    expect(data().chat.map(m => [m.from, m.text])).toEqual([['user', 'How is today?'], ['guru', 'Fine.']])
    expect(data().chat[1]).toMatchObject({ source: 'offline', replies: ['How is Monday?'], topic: { intent: 'day', people: ['ari'] }, cards: [{ type: 'day' }] })
    expect(store.getData().chat[0].id).not.toBe(data().chat[1].id)
  })

  it('does nothing when nothing was typed', async () => {
    const { chat, data } = await setup(), rev = data().rev
    for (const line of ['', '   ', '\n\t']) expect(chat.send(line, null)).toBe(false)
    expect(data().rev).toBe(rev)
    expect(hooks.understand).not.toHaveBeenCalled()
  })

  it('reads `about` for the first question only, and hands it to the reader', async () => {
    const { chat } = await setup()
    chat.send('How does she like it?', 'ari')
    expect(hooks.understand.mock.calls[0][1]).toMatchObject({ about: 'ari' })
    chat.send('And Monday?', null)
    expect(hooks.understand.mock.calls[1][1]).toMatchObject({ about: null })
  })

  it('keeps the words where they are when nothing can be saved', async () => {
    const { chat, data } = await setup()
    storage.mode = 'full'
    expect(chat.send('How is today?', null)).toBe(false)
    expect(data().chat).toEqual([])
  })

  it('answers with "lost" and says so in the console when reading or answering breaks', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    hooks.answer.mockImplementation((read: Understood) => { if (read.intent !== 'lost') throw new Error('broken'); return reply('I cannot answer this yet.', { topic: read }) })
    const { chat, data } = await setup()
    expect(chat.send('Anything', null)).toBe(true)
    expect(data().chat[1].text).toBe('I cannot answer this yet.')
    expect(error).toHaveBeenCalled()
    hooks.understand.mockImplementation(() => { throw new Error('broken') })
    expect(chat.send('Anything else', null)).toBe(true)
    expect(data().chat).toHaveLength(4)
    expect(data().chat[3].text).toBe('I cannot answer this yet.')
  })

  it('keeps the newest 300 messages', async () => {
    const { store, chat, data } = await setup()
    store.commit(d => { for (let i = 0; i < 299; i++) d.chat.push({ id: `old${i}`, at: NOW.toISOString(), from: i % 2 ? 'guru' : 'user', text: `old ${i}` }) })
    expect(chat.send('One more', null)).toBe(true)
    expect(data().chat).toHaveLength(300)
    expect(data().chat[0].id).toBe('old1')
    expect(data().chat.at(-1)!.from).toBe('guru')
    expect(chat.send('And another', null)).toBe(true)
    expect(data().chat).toHaveLength(300)
    expect(data().chat[0].id).toBe('old3')
  })
})

describe('what an answer asks of the open draft', () => {
  const note: Draft = { kind: 'note', personId: 'ari', text: 'Keys on the 28th' }

  it('"save it" saves the draft, and the answer stands', async () => {
    hooks.answer.mockReturnValue(reply('Saved.', { act: 'save-draft' }))
    const { chat, data, state } = await setup(note)
    chat.send('save it', null)
    expect(data().people.find(p => p.id === 'ari')!.notes.map(n => n.text)).toEqual(['Keys on the 28th'])
    expect(state()).toBe('saved')
    expect(data().chat.at(-1)!.text).toBe('Saved.')
  })
  it('"save it" without an open draft saves nothing', async () => {
    hooks.answer.mockReturnValue(reply('There is nothing to save.', { act: 'save-draft' }))
    const { chat, data } = await setup()
    chat.send('save it', null)
    expect(data().notes).toEqual([])
    expect(data().chat.at(-1)!.text).toBe('There is nothing to save.')
  })
  it('"forget it" drops the draft', async () => {
    hooks.answer.mockReturnValue(reply('Not saved.', { act: 'drop-draft' }))
    const { chat, data, card } = await setup(note)
    const rev = data().rev
    chat.send('forget it', null)
    expect(card().state).toBe('dropped')
    expect(data().rev).toBe(rev + 1)
    expect(data().people[0].notes).toEqual([])
  })
  it('a new draft puts the old one aside', async () => {
    hooks.answer.mockReturnValue(reply('Done.', { act: 'replace-draft', cards: [{ type: 'draft', draft: { ...note, text: 'Keys on the 29th' }, state: 'open' }] }))
    const { chat, data, card, context } = await setup(note).then(async s => ({ ...s, context: await import('../../../src/ask/context') }))
    chat.send('make it the 29th', null)
    expect(card().state).toBe('changed')
    expect(context.openDraft(data())).toMatchObject({ draft: { text: 'Keys on the 29th' } })
  })
  it('an act without an open draft changes no card', async () => {
    hooks.answer.mockReturnValue(reply('Nothing to drop.', { act: 'drop-draft' }))
    const { chat, data } = await setup(undefined)
    const rev = data().rev
    chat.send('forget it', null)
    expect(data().rev).toBe(rev + 1)
  })
  it('a save that fails gives the failure as the whole answer', async () => {
    hooks.answer.mockReturnValue(reply('Saved.', { act: 'save-draft', cards: [{ type: 'day', date: '2027-01-07', level: 1, text: 'x' }] }))
    const goal: Draft = { kind: 'goal', horizon: 'week', title: 'Swim' }
    const { chat, data, state, store } = await setup(goal)
    const a = await import('../../../src/state/actions')
    for (const title of ['One', 'Two', 'Three']) a.addGoal('week', title)
    chat.send('save it', null)
    expect(data().chat.at(-1)).toMatchObject({ text: (store.failure('limit') as { message: string }).message, cards: [], replies: [] })
    expect(state()).toBe('open')
  })
})

describe('"Save"', () => {
  const kinds: [string, Draft, (d: ReturnType<typeof Object>) => unknown][] = [
    ['a note for somebody', { kind: 'note', personId: 'ari', text: 'Keys' }, d => (d as never as { people: { id: string; notes: unknown[] }[] }).people.find(p => p.id === 'ari')!.notes],
    ['an own note', { kind: 'note', text: 'Own' }, d => (d as never as { notes: unknown[] }).notes],
    ['a reminder with an hour', { kind: 'follow-up', personId: 'bo', text: 'Call', due: '2027-01-08', at: '10:00' }, d => (d as never as { people: { id: string; followUps: unknown[] }[] }).people.find(p => p.id === 'bo')!.followUps],
    ['an own reminder without a day', { kind: 'follow-up', text: 'Bank' }, d => (d as never as { reminders: unknown[] }).reminders],
    ['a meeting', { kind: 'meeting', title: 'Lunch', start: '2027-01-09T12:00:00.000Z', minutes: 60, personIds: ['ari'], names: ['Alex'], place: 'Cafe' }, d => (d as never as { meetings: unknown[] }).meetings],
    ['a goal', { kind: 'goal', horizon: 'month', title: 'Read', perWeek: 3 }, d => (d as never as { goals: unknown[] }).goals],
    ['a date', { kind: 'date', title: 'Tết', calendar: 'lunar', month: 1, day: 1 }, d => (d as never as { dates: unknown[] }).dates],
  ]
  it.each(kinds)('saves %s, takes it back, and saves it again', async (_, draft, list) => {
    const { chat, data, card, state } = await setup(draft)
    const saved = chat.saveDraft('msg_1.0')
    expect(saved.ok).toBe(true)
    expect(list(data())).toHaveLength(1)
    expect(state()).toBe('saved')
    expect(card().savedId).toBe(saved.ok && saved.value)
    if (!saved.ok) return
    expect(saved.undo?.().ok).toBe(true)
    expect(list(data())).toHaveLength(0)
    expect(state(), 'the card is open again').toBe('open')
    const again = chat.saveDraft('msg_1.0')
    expect(again.ok).toBe(true)
    expect(list(data())).toHaveLength(1)
    expect(state()).toBe('saved')
  })

  it('writes a note with "Show it again" as a reminder for that day, only when the switch is on', async () => {
    const on = await setup({ kind: 'note', personId: 'ari', text: 'Keys', again: { date: '2027-01-28', on: true } })
    on.chat.saveDraft('msg_1.0')
    expect(on.data().people[0].followUps).toMatchObject([{ text: 'Keys', due: '2027-01-28' }])
    vi.resetModules(); storage.clear()
    const off = await setup({ kind: 'note', personId: 'ari', text: 'Keys', again: { date: '2027-01-28', on: false } })
    off.chat.saveDraft('msg_1.0')
    expect(off.data().people[0].followUps.filter(f => f.text === 'Keys' && f.due)).toHaveLength(0)
  })

  it('writes a birthday the way the person sheet does, with or without a year', async () => {
    const { chat, data, state } = await setup({ kind: 'birthday', personId: 'ari', month: 5, day: 4 })
    expect(chat.saveDraft('msg_1.0').ok).toBe(true)
    expect(data().people[0].birth).toMatchObject({ monthDay: '05-04' })
    expect(state()).toBe('saved')
    vi.resetModules(); storage.clear()
    const full = await setup({ kind: 'birthday', personId: 'ari', month: 5, day: 4, year: 1990 })
    expect(full.chat.saveDraft('msg_1.0').ok).toBe(true)
    expect(full.data().people[0].birth).toMatchObject({ date: '1990-05-04' })
  })

  it('refuses a fourth goal and leaves the draft open', async () => {
    const { chat, data, state, store } = await setup({ kind: 'goal', horizon: 'week', title: 'Swim' })
    const a = await import('../../../src/state/actions')
    for (const title of ['One', 'Two', 'Three']) a.addGoal('week', title)
    const result = chat.saveDraft('msg_1.0')
    expect(result).toEqual(store.failure('limit'))
    expect(data().goals).toHaveLength(3)
    expect(state()).toBe('open')
  })

  it('does not save twice, nor something that is not a draft or not open', async () => {
    const { chat, data } = await setup({ kind: 'note', text: 'Once' })
    expect(chat.saveDraft('msg_1.0').ok).toBe(true)
    expect(chat.saveDraft('msg_1.0').ok).toBe(false)
    expect(data().notes).toHaveLength(1)
    expect(chat.saveDraft('msg_9.0').ok).toBe(false)
    expect(chat.saveDraft('nonsense').ok).toBe(false)
  })

  it('does not save a draft about a person who is gone', async () => {
    const { chat, store, data, state } = await setup({ kind: 'note', personId: 'ari', text: 'Keys' })
    store.commit(d => { d.people = d.people.filter(p => p.id !== 'ari') })
    expect(chat.saveDraft('msg_1.0').ok).toBe(false)
    expect(data().notes).toEqual([])
    expect(state()).toBe('open')
  })
})

describe('clearing', () => {
  it('clears the conversation and brings it back with Undo', async () => {
    const { chat, data } = await setup()
    chat.send('One', null); chat.send('Two', null)
    const cleared = chat.clearChat()
    expect(data().chat).toEqual([])
    expect(cleared.ok && cleared.undo?.().ok).toBe(true)
    expect(data().chat).toHaveLength(4)
  })
})

describe('the service', () => {
  const wordy = () => hooks.answer.mockReturnValue(reply('GURU says.'))
  const withKey = async () => {
    const s = await setup()
    s.store.commit(d => { d.settings.ai = { kind: 'gemini', key: 'made-up-key-7Kd2', model: 'gemini-flash-latest' } })
    return s
  }
  const later = () => new Promise<void>(resolve => setTimeout(resolve, 0))
  const flush = async () => { for (let i = 0; i < 4; i++) await later() }

  it('is asked only with a key, and puts its words in place of GURU\'s', async () => {
    wordy()
    hooks.askService.mockResolvedValue({ ok: true, text: 'The service says.' })
    const { chat, data } = await withKey()
    chat.send('How is today?', null)
    expect(chat.readService().writing).toBe(data().chat[1].id)
    await flush()
    expect(chat.readService().writing).toBeNull()
    expect(data().chat[1]).toMatchObject({ text: 'The service says.', source: 'ai', replies: ['How is Monday?'] })
    expect(hooks.askService.mock.calls[0][0]).toMatchObject({ question: 'How is today?', history: [] })
  })
  it('is not asked without a key', async () => {
    const { chat } = await setup()
    chat.send('How is today?', null)
    expect(hooks.askService).not.toHaveBeenCalled()
    expect(chat.readService().writing).toBeNull()
  })
  it('is not asked for writing, danger, health, help or anything that acts on a draft', async () => {
    const { chat } = await withKey()
    for (const [intent, extra] of [['note', {}], ['meeting', {}], ['danger', {}], ['health', {}], ['help', {}], ['not-mine', {}], ['day', { act: 'drop-draft' }]] as const) {
      hooks.understand.mockReturnValue(u(intent)); hooks.answer.mockReturnValue(reply('Own.', { topic: u(intent), ...extra }))
      chat.send(`ask ${intent}`, null)
    }
    expect(hooks.askService).not.toHaveBeenCalled()
  })
  it('words the message of a "say" answer in its words card only', async () => {
    hooks.understand.mockReturnValue(u('say')); hooks.answer.mockReturnValue(reply('Here are the words.', { topic: u('say'), cards: [{ type: 'words', text: 'I will be late.' }] }))
    hooks.askService.mockResolvedValue({ ok: true, text: 'Running late, sorry.' })
    const { chat, data } = await withKey()
    chat.send('Tell Dana I will be late', null)
    await flush()
    expect(data().chat[1].text).toBe('Here are the words.')
    expect(data().chat[1].cards).toEqual([{ type: 'words', text: 'Running late, sorry.' }])
  })
  it('stops at once with "Stop", and a late answer changes nothing', async () => {
    wordy()
    let finish!: (value: unknown) => void
    hooks.askService.mockReturnValue(new Promise(resolve => { finish = resolve }))
    const { chat, data } = await withKey()
    chat.send('How is today?', null)
    await flush()
    chat.stopWriting()
    expect(chat.readService().writing).toBeNull()
    finish({ ok: true, text: 'Too late.' })
    await flush()
    expect(data().chat[1].text).toBe('GURU says.')
  })
  it('the next question brings GURU\'s own answer for the one before', async () => {
    wordy()
    const signals: AbortSignal[] = []
    hooks.askService.mockImplementation((_: unknown, signal: AbortSignal) => { signals.push(signal); return new Promise(() => {}) })
    const { chat, data } = await withKey()
    chat.send('First', null)
    await flush()
    chat.send('Second', null)
    await flush()
    expect(signals[0].aborted).toBe(true)
    expect(chat.readService().writing).toBe(data().chat[3].id)
    expect(data().chat[1].text).toBe('GURU says.')
  })
  it.each([['offline'], ['slow'], ['limit'], ['empty'], ['key']] as const)('keeps GURU\'s answer and remembers why: %s', async why => {
    wordy()
    hooks.askService.mockResolvedValue({ ok: false, why })
    const { chat, data } = await withKey()
    chat.send('How is today?', null)
    await flush()
    expect(data().chat[1].text).toBe('GURU says.')
    expect(chat.readService()).toEqual({ writing: null, why: { id: data().chat[1].id, why } })
    hooks.askService.mockReturnValue(new Promise(() => {}))
    chat.send('Next', null)
    expect(chat.readService().why).toBeNull()
    await flush()
  })
  it('gives GURU\'s own danger answer when the service says DANGER', async () => {
    wordy()
    hooks.askService.mockResolvedValue({ ok: false, why: 'danger' })
    hooks.answer.mockImplementation((read: Understood) => read.intent === 'danger' ? reply('Please call 988.', { topic: read, replies: [] }) : reply('GURU says.'))
    const { chat, data } = await withKey()
    chat.send('Is this normal?', null)
    await flush()
    expect(data().chat[1]).toMatchObject({ text: 'Please call 988.', source: 'offline', replies: [], topic: { intent: 'danger' } })
  })
  it('takes a running question back with the conversation', async () => {
    wordy()
    let seen!: AbortSignal
    hooks.askService.mockImplementation((_: unknown, signal: AbortSignal) => { seen = signal; return new Promise(() => {}) })
    const { chat, data } = await withKey()
    chat.send('How is today?', null)
    await flush()
    chat.clearChat()
    expect(seen.aborted).toBe(true)
    expect(chat.readService().writing).toBeNull()
    expect(data().chat).toEqual([])
    await later()
  })
  it('never sends anything while the phone is offline', async () => {
    wordy()
    vi.stubGlobal('navigator', { onLine: false })
    const { chat } = await withKey()
    chat.send('How is today?', null)
    expect(hooks.askService).not.toHaveBeenCalled()
  })
})
