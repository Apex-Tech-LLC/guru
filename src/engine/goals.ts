// Goals: at most three active at once in each span (week, month, year, life).
import type { Goal, Horizon } from '../types'
import { parseIsoDate, addDays, startOfDay, uid } from './dates'

export const GOAL_LIMIT = 3

export const HORIZON_LABEL: Record<Horizon, string> = {
  week: 'this week',
  month: 'this month',
  year: 'this year',
  life: 'this chapter',
}

export function activeGoals(goals: Goal[], horizon: Horizon): Goal[] {
  return goals.filter((g) => g.horizon === horizon && g.status === 'active')
}

export function canAddGoal(goals: Goal[], horizon: Horizon): boolean {
  return activeGoals(goals, horizon).length < GOAL_LIMIT
}

export class GoalLimitError extends Error {
  constructor(public horizon: Horizon) {
    super(`You have ${GOAL_LIMIT} goals for ${HORIZON_LABEL[horizon]}. Three is the limit for each span. Finish or drop one to add another.`)
  }
}

/** Returns the new list, or throws GoalLimitError when the span is full. */
export function addGoal(goals: Goal[], horizon: Horizon, title: string, target_date?: string): Goal[] {
  const t = title.trim()
  if (!t) return goals
  if (!canAddGoal(goals, horizon)) throw new GoalLimitError(horizon)
  const g: Goal = { id: uid('goal'), horizon, title: t, target_date, status: 'active', createdAt: new Date().toISOString() }
  return [...goals, g]
}

export function completeGoal(goals: Goal[], id: string): Goal[] {
  return goals.map((g) => (g.id === id ? { ...g, status: 'done', doneAt: new Date().toISOString() } : g))
}

export function archiveGoal(goals: Goal[], id: string): Goal[] {
  return goals.map((g) => (g.id === id ? { ...g, status: 'archived' } : g))
}

/** Bringing a goal back counts against the limit like a new one. */
export function reopenGoal(goals: Goal[], id: string): Goal[] {
  const g = goals.find((x) => x.id === id)
  if (!g) return goals
  if (!canAddGoal(goals, g.horizon)) throw new GoalLimitError(g.horizon)
  return goals.map((x) => (x.id === id ? { ...x, status: 'active', doneAt: undefined } : x))
}

/** Repeating goals count distinct calendar days in the chosen calendar week. */
export function goalProgress(goal: Goal, now: Date, weekStart: number): { count: number; target: number; done: boolean; dates: string[] } {
  const from = startOfDay(now)
  from.setDate(from.getDate() - (from.getDay() - weekStart + 7) % 7)
  const to = addDays(from, 7)
  const dates = [...new Set(goal.ticks ?? [])].filter(d => { const date = parseIsoDate(d); return date >= from && date < to }).sort()
  const target = goal.perWeek ?? 1
  return { count: goal.perWeek ? dates.length : goal.status === 'done' ? 1 : 0, target, done: goal.perWeek ? dates.length >= target : goal.status === 'done', dates }
}
