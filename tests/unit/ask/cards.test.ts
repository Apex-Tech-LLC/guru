// A draft card and the sheet that "Change" opens.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatCard, Draft } from '../../../src/types'
import { MemoryStorage, fakePerson } from '../data/helpers'

beforeEach(() => { vi.resetModules(); vi.stubGlobal('localStorage', new MemoryStorage()) })
afterEach(() => vi.unstubAllGlobals())
async function setup(draft: Draft, state: 'open' | 'changed' = 'open') {
  const store = await import('../../../src/state/store'), a = await import('../../../src/state/actions'), cards = await import('../../../src/ask/cards'), context = await import('../../../src/ask/context')
  store.commit(d => {
    d.people.push(fakePerson('ari'), fakePerson('bo'))
    d.chat.push({ id: 'msg_1', at: '2027-01-07T22:08:00.000Z', from: 'guru', text: 'Like this?', cards: [{ type: 'day', date: '2027-01-07', level: 3, text: 'Strong day' }, { type: 'draft', draft, state }] })
  })
  const card = () => cards.cardAt(store.getData(), 'msg_1.1') as Extract<ChatCard, { type: 'draft' }>
  return { store, a, cards, context, card, state: () => cards.draftState(store.getData(), card()) }
}

it('finds a card by its place and nothing behind a wrong place', async () => {
  const { store, cards } = await setup({ kind: 'note', personId: 'ari', text: 'Keys' }), data = store.getData()
  expect(cards.cardRef('msg_1', 1)).toBe('msg_1.1')
  expect(cards.cardAt(data, 'msg_1.0')).toMatchObject({ type: 'day' })
  expect(cards.draftAt(data, 'msg_1.1')).toEqual({ kind: 'note', personId: 'ari', text: 'Keys' })
  expect(cards.draftAt(data, 'msg_1.0'), 'a card of another kind holds no draft').toBeNull()
  for (const ref of [undefined, '', 'msg_1', 'msg_1.', '.1', 'msg_1.9', 'msg_1.x', 'msg_1.-1', 'msg_2.1']) expect(cards.cardAt(data, ref), String(ref)).toBeNull()
})

it('says "saved" once the sheet has saved, and opens the card again after "Undo"', async () => {
  const { store, a, cards, context, card, state } = await setup({ kind: 'note', personId: 'ari', text: 'Keys' })
  // The person was changed in the sheet: the card finds the note there too.
  const saved = a.addNote('bo', 'Keys on the 28th')
  if (!saved.ok) throw Error('This was not saved')
  cards.settleDraft('msg_1.1', saved.value)
  expect(card()).toMatchObject({ state: 'saved', savedId: saved.value })
  expect(state()).toBe('saved')
  expect(cards.draftAt(store.getData(), 'msg_1.1')).toBeNull()
  expect(context.openDraft(store.getData())).toBeNull()
  expect(saved.undo?.().ok).toBe(true)
  expect(state()).toBe('open')
  expect(context.openDraft(store.getData())).toMatchObject({ messageId: 'msg_1', card: 1 })
  const again = a.addNote('ari', 'Keys')
  if (again.ok) cards.settleDraft('msg_1.1', again.value)
  expect(state()).toBe('saved')
})

it('knows a saved birthday by the person, and leaves a card that was replaced alone', async () => {
  const { a, cards, state } = await setup({ kind: 'birthday', personId: 'ari', month: 5, day: 4 })
  const saved = a.updatePerson('ari', { birth: { monthDay: '05-04' } })
  cards.settleDraft('msg_1.1', 'ari')
  expect(state()).toBe('saved')
  expect(saved.ok && saved.undo?.().ok).toBe(true)
  expect(state()).toBe('open')
  cards.settleDraft(undefined, 'ari')
  cards.settleDraft('msg_9.1', 'ari')
  expect(state(), 'a place that is gone changes nothing').toBe('open')
})

it('keeps "Changed below." for a draft that a later one replaced', async () => {
  const { store, cards, context, state } = await setup({ kind: 'note', text: 'Keys' }, 'changed')
  expect(state()).toBe('changed')
  expect(cards.draftAt(store.getData(), 'msg_1.1')).toBeNull()
  expect(context.openDraft(store.getData())).toBeNull()
})

// ---------- reading a card ----------
// A restored backup can hold anything. `readCard` gives a card with every field typed, or null; nothing is drawn without it.
const read = async (value: unknown) => (await import('../../../src/ask/cards')).readCard(value)

it.each<[string, unknown]>([
  ['day', { type: 'day', date: '2027-01-09', level: 3, text: 'Steady' }],
  ['dates', { type: 'dates', purpose: 'ask', personId: 'ari', title: 'Ask', picks: [{ date: '2027-01-09', start: '2027-01-09T15:00:00.000Z', end: '2027-01-09T16:00:00.000Z', kind: 'best', text: 'Good', meetingId: 'm1' }] }],
  ['someone', { type: 'someone', personId: 'ari', text: 'Write' }],
  ['prep', { type: 'prep', meetingId: 'm1' }],
  ['goal-list', { type: 'goal-list', horizon: 'week', goalId: 'g1' }],
  ['moon-date', { type: 'moon-date', date: '2027-02-06' }],
  ['agenda', { type: 'agenda', items: [{ kind: 'meeting', id: 'm1', date: '2027-01-09', personId: 'ari' }] }],
  ['notes', { type: 'notes', items: [{ id: 'n1', personId: 'ari' }] }],
  ['words', { type: 'words', text: 'I will be late.', personId: 'ari' }],
  ['rows', { type: 'rows', items: [{ icon: 'save', title: 'Save a backup', sub: 'Now', to: { act: 'backup' } }, { title: 'Open', to: { sheet: 'ai', id: 'x', values: { a: 'b' } } }, { title: 'Go', to: { href: '#/me' } }] }],
  ['calls', { type: 'calls', items: [{ label: 'Call 988', href: 'tel:988' }] }],
  ['draft', { type: 'draft', state: 'open', draft: { kind: 'note', text: 'Keys', personId: 'ari', again: { date: '2027-01-28', on: true } } }],
  ['draft of a reminder', { type: 'draft', state: 'saved', savedId: 'f1', draft: { kind: 'follow-up', text: 'Call', due: '2027-01-08', at: '10:00' } }],
  ['draft of a meeting', { type: 'draft', state: 'changed', draft: { kind: 'meeting', title: 'Lunch', start: '2027-01-09T12:00:00.000Z', minutes: 60, personIds: ['ari'], names: ['Alex'], place: 'Cafe' } }],
  ['draft of a goal', { type: 'draft', state: 'dropped', draft: { kind: 'goal', horizon: 'month', title: 'Read', perWeek: 3 } }],
  ['draft of a date', { type: 'draft', state: 'open', draft: { kind: 'date', title: 'Tết', calendar: 'lunar', month: 1, day: 30, leap: true, personId: 'ari' } }],
  ['draft of a birthday', { type: 'draft', state: 'open', draft: { kind: 'birthday', personId: 'ari', month: 5, day: 4, year: 1990 } }],
])('reads a whole %s card as it is', async (_, card) => { expect(await read(card)).toEqual(card) })

it.each(['verify', 'pick-date', 'brief', 'lunar', 'person', 'facts'])('knows the old card %s, and keeps no data of it', async type => {
  const cards = await import('../../../src/ask/cards'), card = cards.readCard({ type, data: { anything: 1 } })
  expect(card).toEqual({ type, data: null })
  expect(cards.isOldCard(card!)).toBe(true)
})

it.each<[string, unknown]>([
  ['nothing', undefined], ['null', null], ['a number', 7], ['a string', 'day'], ['a list', []], ['no type', {}], ['an unknown type', { type: 'weather' }],
  ['a day without its date', { type: 'day', level: 2, text: 'x' }], ['a day with a date that is not one', { type: 'day', date: '2027-02-30', level: 2, text: 'x' }],
  ['a day with a level out of range', { type: 'day', date: '2027-01-09', level: 5, text: 'x' }], ['a day with a level of 2.5', { type: 'day', date: '2027-01-09', level: 2.5, text: 'x' }],
  ['a day without words', { type: 'day', date: '2027-01-09', level: 2, text: ' ' }],
  ['dates without picks', { type: 'dates', picks: [] }], ['dates of picks that are not days', { type: 'dates', picks: [{ date: 'Friday' }, 3, null] }], ['dates with picks that are no list', { type: 'dates', picks: 'x' }],
  ['someone without a person', { type: 'someone' }], ['prep without a meeting', { type: 'prep', meetingId: '' }], ['goal-list with a span that is none', { type: 'goal-list', horizon: 'decade' }],
  ['moon-date without a day', { type: 'moon-date', date: 'soon' }], ['an agenda of nothing', { type: 'agenda', items: [] }], ['an agenda of rows that are wrong', { type: 'agenda', items: [{ kind: 'weather', id: 'x', date: '2027-01-09' }, { kind: 'meeting', date: '2027-01-09' }, { kind: 'meeting', id: 'm', date: 'x' }] }],
  ['notes without ids', { type: 'notes', items: [{ personId: 'ari' }] }], ['words without words', { type: 'words', text: '' }], ['words that are a number', { type: 'words', text: 4 }],
  ['rows without titles', { type: 'rows', items: [{ sub: 'x' }] }], ['calls without an address', { type: 'calls', items: [{ label: 'Call' }] }],
  ['a draft without a state', { type: 'draft', draft: { kind: 'note', text: 'x' } }], ['a draft in a state that is none', { type: 'draft', state: 'done', draft: { kind: 'note', text: 'x' } }],
  ['a draft of a kind that is none', { type: 'draft', state: 'open', draft: { kind: 'poem', text: 'x' } }],
  ['a note without words', { type: 'draft', state: 'open', draft: { kind: 'note', text: '' } }], ['a reminder without words', { type: 'draft', state: 'open', draft: { kind: 'follow-up', due: '2027-01-08' } }],
  ['a meeting without a title', { type: 'draft', state: 'open', draft: { kind: 'meeting', start: '2027-01-09T12:00:00.000Z', minutes: 60, personIds: [], names: [] } }],
  ['a meeting without a time', { type: 'draft', state: 'open', draft: { kind: 'meeting', title: 'x', start: 'noon', minutes: 60 } }], ['a meeting of no length', { type: 'draft', state: 'open', draft: { kind: 'meeting', title: 'x', start: '2027-01-09T12:00:00.000Z', minutes: 0 } }],
  ['a goal of a span that is none', { type: 'draft', state: 'open', draft: { kind: 'goal', horizon: 'decade', title: 'x' } }], ['a goal without a title', { type: 'draft', state: 'open', draft: { kind: 'goal', horizon: 'week' } }],
  ['a date in month 13', { type: 'draft', state: 'open', draft: { kind: 'date', title: 'x', calendar: 'solar', month: 13, day: 1 } }], ['a solar date on day 32', { type: 'draft', state: 'open', draft: { kind: 'date', title: 'x', calendar: 'solar', month: 1, day: 32 } }],
  ['a lunar date on day 31', { type: 'draft', state: 'open', draft: { kind: 'date', title: 'x', calendar: 'lunar', month: 1, day: 31 } }], ['a date of a calendar that is none', { type: 'draft', state: 'open', draft: { kind: 'date', title: 'x', calendar: 'mayan', month: 1, day: 1 } }],
  ['a birthday without a person', { type: 'draft', state: 'open', draft: { kind: 'birthday', month: 5, day: 4 } }], ['a birthday without a day', { type: 'draft', state: 'open', draft: { kind: 'birthday', personId: 'ari', month: 5 } }],
])('reads %s as no card', async (_, card) => { expect(await read(card)).toBeNull() })

it('leaves out a field that is wrong and keeps the card', async () => {
  expect(await read({ type: 'day', date: '2027-01-09', level: 2, text: 'x', personId: 4, extra: true })).toEqual({ type: 'day', date: '2027-01-09', level: 2, text: 'x' })
  expect(await read({ type: 'someone', personId: 'ari', text: 7 })).toEqual({ type: 'someone', personId: 'ari' })
  expect(await read({ type: 'dates', purpose: 'dance', title: 3, picks: [{ date: '2027-01-09', kind: 'lovely', text: 5, meetingId: 7 }] })).toEqual({ type: 'dates', picks: [{ date: '2027-01-09' }] })
  expect(await read({ type: 'draft', state: 'open', savedId: 4, draft: { kind: 'note', text: 'x', personId: 3, again: { date: 'soon', on: true } } })).toEqual({ type: 'draft', state: 'open', draft: { kind: 'note', text: 'x' } })
  expect(await read({ type: 'draft', state: 'open', draft: { kind: 'follow-up', text: 'x', due: 'later', at: '10:00' } })).toEqual({ type: 'draft', state: 'open', draft: { kind: 'follow-up', text: 'x' } })
  expect(await read({ type: 'draft', state: 'open', draft: { kind: 'follow-up', text: 'x', due: '2027-01-08', at: '25:00' } })).toEqual({ type: 'draft', state: 'open', draft: { kind: 'follow-up', text: 'x', due: '2027-01-08' } })
  expect(await read({ type: 'draft', state: 'open', draft: { kind: 'birthday', personId: 'ari', month: 5, day: 4, year: 1500 } })).toMatchObject({ draft: { kind: 'birthday' } })
  expect(await read({ type: 'draft', state: 'open', draft: { kind: 'goal', horizon: 'week', title: 'x', perWeek: 9 } })).toEqual({ type: 'draft', state: 'open', draft: { kind: 'goal', horizon: 'week', title: 'x' } })
})

it('keeps a time only as a pair whose end is after its start', async () => {
  const picks = (pick: object) => ({ type: 'dates', picks: [{ date: '2027-01-09', ...pick }] })
  expect(await read(picks({ start: '2027-01-09T15:00:00.000Z' }))).toEqual({ type: 'dates', picks: [{ date: '2027-01-09' }] })
  expect(await read(picks({ start: '2027-01-09T16:00:00.000Z', end: '2027-01-09T15:00:00.000Z' }))).toEqual({ type: 'dates', picks: [{ date: '2027-01-09' }] })
  expect(await read(picks({ start: 'three', end: 'four' }))).toEqual({ type: 'dates', picks: [{ date: '2027-01-09' }] })
})

it('drops a wrong item of a list and keeps the others, and at most eight agenda rows', async () => {
  const good = { kind: 'meeting', id: 'm1', date: '2027-01-09' }
  expect(await read({ type: 'notes', items: [{ id: 'n1' }, 4, null, { id: '' }] })).toEqual({ type: 'notes', items: [{ id: 'n1' }] })
  expect(await read({ type: 'rows', items: [{ title: 'A' }, { icon: 'x' }, 'no'] })).toEqual({ type: 'rows', items: [{ title: 'A' }] })
  expect(await read({ type: 'agenda', items: Array.from({ length: 12 }, () => good) })).toMatchObject({ items: { length: 8 } })
  expect(await read({ type: 'rows', items: [{ title: 'A', to: { sheet: 'ai', values: { a: 'b', c: 3 } } }] })).toEqual({ type: 'rows', items: [{ title: 'A', to: { sheet: 'ai', values: { a: 'b' } } }] })
})

it('does not let a nonsense card crash the memory of a conversation', async () => {
  const { store, context } = await setup({ kind: 'note', personId: 'ari', text: 'Keys' })
  store.commit(d => {
    d.chat.unshift({ id: 'odd', at: '2027-01-07T22:00:00.000Z', from: 'guru', text: 'x', cards: [{ type: 'draft' } as never, { type: 'draft', state: 'open', draft: null } as never, 5 as never] })
  })
  expect(context.openDraft(store.getData())).toMatchObject({ messageId: 'msg_1', card: 1 })
})
