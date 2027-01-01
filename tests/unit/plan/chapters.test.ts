import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryStorage } from '../data/helpers'
let storage: MemoryStorage
beforeEach(() => {
  vi.resetModules()
  storage = new MemoryStorage()
  vi.stubGlobal('localStorage', storage)
})
afterEach(() => vi.unstubAllGlobals())
const setup = async () => ({
  store: await import('../../../src/state/store'),
  actions: await import('../../../src/state/actions'),
})
describe('chapter answers belong to their chapter', () => {
  it('repairs old and broken answers, then restores an exported backup without changing typed words', async () => {
    const { store, actions } = await setup()
    expect(
      store.normalise({
        profile: {
          chapters: {
            '0': 'Childhood',
            '35': '  My own words\n',
            '7': 4,
            '36': 'wrong age',
            '84': 'Later',
            '91': 'outside',
          },
        },
      }).profile.chapters,
    ).toEqual({ '0': 'Childhood', '35': '  My own words\n', '84': 'Later' })
    expect(
      store.normalise({ profile: { chapters: ['broken'] } }).profile.chapters,
    ).toEqual({})
    expect(actions.answerChapter(35, '  I choose the work.\n').ok).toBe(true)
    const backup = store.previewBackup(store.exportJson())
    actions.answerChapter(35, 'Another answer')
    expect(store.restoreBackup(backup).ok).toBe(true)
    expect(store.getData().profile.chapters?.['35']).toBe(
      '  I choose the work.\n',
    )
    expect(actions.answerChapter(36, 'Not a chapter')).toMatchObject({
      ok: false,
    })
    const removed = actions.answerChapter(35, '')
    expect(store.getData().profile.chapters?.['35']).toBeUndefined()
    expect(removed.ok && removed.undo?.().ok).toBe(true)
    expect(store.getData().profile.chapters?.['35']).toBe(
      '  I choose the work.\n',
    )
  })
  it('two tabs answer two chapters and undo only their own answer, including the first answer in an old profile', async () => {
    const a = await setup(),
      first = a.actions.answerChapter(35, 'My decision')
    vi.resetModules()
    const b = await setup()
    b.actions.answerChapter(42, 'My next chapter')
    expect(first.ok && first.undo?.().ok).toBe(true)
    const latest = JSON.parse(storage.getItem(a.store.DATA_KEY)!)
    expect(latest.profile.chapters).toEqual({ '42': 'My next chapter' })
  })
  it('keeps a review and its goal together, makes the goal once, and retains the answer when the span is full', async () => {
    const { store, actions: a } = await setup(),
      review = a.saveReview(
        {
          kind: 'weekly',
          went_well: '',
          got_in_way: '',
          next_focus: 'Call a friend',
        },
        true,
      )
    expect(review.ok).toBe(true)
    if (!review.ok) throw new Error('Review missing')
    a.updateReview(review.value, { went_well: 'I made time' }, true)
    expect(store.getData().goals).toHaveLength(1)
    a.addGoal('week', 'Read')
    a.addGoal('week', 'Walk')
    expect(
      a.saveReview(
        {
          kind: 'weekly',
          went_well: '',
          got_in_way: '',
          next_focus: 'Kept as an answer',
        },
        true,
      ).ok,
    ).toBe(true)
    expect(store.getData().goals).toHaveLength(3)
    expect(store.getData().reviews.at(-1)?.next_focus).toBe('Kept as an answer')
    expect(
      a.saveReview({
        kind: 'weekly',
        went_well: '',
        got_in_way: '',
        next_focus: '',
      }),
    ).toMatchObject({ ok: false })
  })
})
