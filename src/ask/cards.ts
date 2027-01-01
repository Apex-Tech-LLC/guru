// A card of the conversation and the sheet that it opens.
// The sheet gets the place of the card (`card` in its values), never the words on it: an address stays in the browser's history, and many browsers copy their history to other devices.
import { commit } from '../state/store'
import type { AppData, ChatCard, Draft } from '../types'

type DraftCard = Extract<ChatCard, { type: 'draft' }>

/** The place of a card: its message and its number there. */
export const cardRef = (messageId: string, card: number): string => `${messageId}.${card}`

/** The card at that place, or null when the message or the card is gone. */
export function cardAt(data: AppData, ref: string | undefined): ChatCard | null {
  const dot = ref?.lastIndexOf('.') ?? -1
  if (!ref || dot < 1 || !/^\d+$/.test(ref.slice(dot + 1))) return null
  return data.chat.find(message => message.id === ref.slice(0, dot))?.cards?.[Number(ref.slice(dot + 1))] ?? null
}

/** How a draft card stands now. One that was saved and then taken back with "Undo" is open again. */
export function draftState(data: AppData, { draft, state, savedId }: DraftCard): DraftCard['state'] {
  if (state !== 'saved') return state
  const person = draft.kind === 'birthday' ? data.people.find(p => p.id === draft.personId) : undefined
  const there = draft.kind === 'birthday'
    ? !!(person?.birth?.date || person?.birth?.monthDay)
    : [data.notes, data.reminders, data.meetings, data.goals, data.dates, ...data.people.flatMap(p => [p.notes, p.followUps])].some(list => list.some(item => item.id === savedId))
  return there ? 'saved' : 'open'
}

/** What a sheet opened with "Change" starts from: the draft of that card, as long as it is open. */
export function draftAt(data: AppData, ref: string | undefined): Draft | null {
  const card = cardAt(data, ref)
  return card?.type === 'draft' && draftState(data, card) === 'open' ? card.draft : null
}

/** The sheet has saved what the card proposed: from now on the card says so and leads there. Call it after the save, so that "Undo" opens the card again. */
export function settleDraft(ref: string | undefined, savedId: string): void {
  if (!ref) return
  commit(data => {
    const card = cardAt(data, ref)
    if (card?.type === 'draft') Object.assign(card, { state: 'saved', savedId })
  })
}
