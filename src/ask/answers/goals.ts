// The goals of the user and whether they were kept. A tick is done in the card, never by this answer.
import { GOALS } from '../../content/memory'
import { addDays, isoDate, startOfDay } from '../../engine/dates'
import { goalRows, type GoalRow } from '../../reading/plan'
import type { AppData, Goal, Horizon } from '../../types'
import { numberWord } from '../phrase'
import type { Answer, Reply, Span, Understood } from '../types'
import type { Question } from '../wording'
import { asked } from './asked'
import { WRITE } from '../../content/say'
import { cap, daySpan, fold, inSpan, follow, reply, rowsCard, spanText, thisSpan } from './shared'

const wordsOf = (text: string): string[] => fold(text).split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2)

/** The same word, or the same word with another ending: "finish" and "finished". */
const alike = (a: string, b: string): boolean => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)))

/** The goal that the user's words name: the one that shares the most of its words, and all of the shorter side. */
function named(text: string, goals: Goal[]): Goal | undefined {
  const said = wordsOf(text), scored = goals.flatMap(goal => {
    const own = wordsOf(goal.title), shared = own.filter(w => said.some(x => alike(x, w))).length
    return shared && shared === Math.min(own.length, said.length) ? [{ goal, shared }] : []
  })
  return scored.sort((a, b) => b.shared - a.shared)[0]?.goal
}

const horizonOf = (u: Understood): Horizon => u.horizon ?? (u.when?.kind === 'month' ? 'month' : u.when?.kind === 'year' ? 'year' : 'week')

/** Ticks of a habit in the days of a past time. */
const ticksIn = (goal: Goal, span: Span): number => new Set((goal.ticks ?? []).filter(d => d >= span.from && d <= span.to)).size

function past(u: Understood, span: Span, data: AppData, now: Date): Reply {
  const words = spanText(span, data, now), habits = data.goals.filter(g => g.perWeek && g.status !== 'archived' && g.createdAt.slice(0, 10) <= span.to)
  const next: Question[] = [{ intent: 'goals', horizon: 'week' }, { intent: 'goals', horizon: 'month' }]
  if (!habits.length) return reply(u, GOALS.noHabit(words), [], follow(u, data, now, ...next))
  const ofTarget = span.kind === 'week'
  return reply(u, habits.slice(0, 2).map(g => GOALS.ticks(g.title, ticksIn(g, span), numberWord(ticksIn(g, span)).toLowerCase(), words, ofTarget ? numberWord(g.perWeek!).toLowerCase() : undefined)).join(' '), [], follow(u, data, now, ...next))
}

function sentence(rows: GoalRow[], period: string): string {
  const open = rows.filter(r => !r.done).length, done = rows.length - open
  if (!rows.length) return GOALS.none(period)
  const text = !done ? GOALS.open(cap(numberWord(open))) : !open ? GOALS.allDone : GOALS.both(cap(numberWord(done)), cap(numberWord(open)))
  const habit = rows.find(r => !r.done && r.times && r.times.of > r.times.done)
  const more = habit?.times ? habit.times.of - habit.times.done : 0
  return habit ? `${text} ${GOALS.needs(habit.title, numberWord(more).toLowerCase(), more === 1 ? 'time' : 'times')}` : text
}

const addGoal = (horizon: Horizon) => rowsCard({ icon: 'goal', title: WRITE.addRow.goal, to: { sheet: 'goal', values: { for: horizon } } })

function current(u: Understood, horizon: Horizon, data: AppData, now: Date): Reply {
  const rows = goalRows(data, horizon, now), span = thisSpan({ kind: horizon === 'life' ? 'year' : horizon, from: '', to: '' }, data, now)
  const others: (Question | null)[] = horizon === 'week' ? [{ intent: 'goals', horizon: 'month' }, { intent: 'best-time', when: daySpan(isoDate(addDays(startOfDay(now), 1))) }, { intent: 'worked', topic: 'hours' }]
    : [{ intent: 'goals', horizon: 'week' }, horizon === 'life' || horizon === 'year' ? null : { intent: 'day', when: span }, horizon === 'life' ? null : { intent: 'year' }, { intent: 'goals', horizon: 'month' }]
  return reply(u, sentence(rows, GOALS.period[horizon]), rows.length ? [{ type: 'goal-list', horizon }] : [addGoal(horizon)], follow(u, data, now, ...(rows.length ? others : [{ intent: 'day' }, { intent: 'help' }] as Question[])))
}

/** The goals that were finished in a time, by the day they were ticked off. */
export function finished(u: Understood, span: Span, data: AppData, now: Date): Reply {
  const words = spanText(span, data, now), done = data.goals.filter(g => g.status === 'done' && g.doneAt && inSpan(isoDate(new Date(g.doneAt)), span))
  const next = follow(u, data, now, { intent: 'goals', horizon: 'week' }, { intent: 'goals', horizon: 'month' }, { intent: 'worked' })
  if (!done.length) return reply(u, GOALS.finishedNone(words), [], next)
  if (done.length === 1) return reply(u, GOALS.finishedOne(words, done[0].title), [], next)
  return reply(u, GOALS.finishedMany(numberWord(done.length).toLowerCase(), words), [rowsCard(...done.map(g => ({ icon: 'check', title: g.title })))], next)
}

/** "I did my walk after lunch": the card has the tick, and the answer says where. */
function ticked(u: Understood, data: AppData, now: Date): Reply {
  const goal = named(u.text ?? '', data.goals.filter(g => g.status === 'active')), before = goal ? undefined : named(u.text ?? '', data.goals.filter(g => g.status === 'done'))
  const tomorrow: Question = { intent: 'day', when: daySpan(isoDate(addDays(startOfDay(now), 1))) }, next = follow(u, data, now, { intent: 'goals', horizon: 'week' }, tomorrow)
  if (before) return reply(u, GOALS.doneAlready(before.title), [{ type: 'goal-list', horizon: before.horizon, goalId: before.id }], next)
  if (goal) return reply(u, !goal.perWeek ? GOALS.tickDone : new Set(goal.ticks).has(isoDate(now)) ? GOALS.tickedAlready : GOALS.tick, [{ type: 'goal-list', horizon: goal.horizon, goalId: goal.id }], next)
  const rows = goalRows(data, 'week', now)
  return reply(u, rows.length ? GOALS.unknown : GOALS.none(GOALS.period.week), rows.length ? [{ type: 'goal-list', horizon: 'week' }] : [addGoal('week')], next)
}

export const goals: Answer = asked((u, data, now) => {
  if (u.done) return ticked(u, data, now)
  if (u.when && u.when.to < isoDate(now)) return past(u, u.when, data, now)
  return current(u, horizonOf(u), data, now)
})
