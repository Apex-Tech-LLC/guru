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
