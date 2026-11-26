import { describe, expect, it } from 'vitest'
import type { Goal } from '../../src/types'
import { GOAL_LIMIT, GoalLimitError, activeGoals, addGoal, archiveGoal, canAddGoal, completeGoal, reopenGoal } from '../../src/engine/goals'

describe('three goals per span', () => {
  it('allows three active goals and blocks a fourth', () => {
    let g: Goal[] = []
    g = addGoal(g, 'week', 'One')
    g = addGoal(g, 'week', 'Two')
    g = addGoal(g, 'week', 'Three')
    expect(GOAL_LIMIT).toBe(3)
    expect(activeGoals(g, 'week')).toHaveLength(3)
    expect(canAddGoal(g, 'week')).toBe(false)
    expect(() => addGoal(g, 'week', 'Four')).toThrow(GoalLimitError)
  })

  it('counts each span on its own', () => {
    let g: Goal[] = []
    for (const t of ['A', 'B', 'C']) g = addGoal(g, 'week', t)
    expect(() => addGoal(g, 'month', 'Monthly')).not.toThrow()
  })

  it('frees a place when a goal is done or dropped', () => {
    let g: Goal[] = []
    for (const t of ['A', 'B', 'C']) g = addGoal(g, 'year', t)
    g = completeGoal(g, g[0].id)
    expect(canAddGoal(g, 'year')).toBe(true)
    g = addGoal(g, 'year', 'D')
    g = archiveGoal(g, g[1].id)
    expect(activeGoals(g, 'year')).toHaveLength(2)
  })

  it('will not reopen a goal into a full span', () => {
    let g: Goal[] = []
    for (const t of ['A', 'B', 'C']) g = addGoal(g, 'week', t)
    const first = g[0].id
    g = completeGoal(g, first)
    g = addGoal(g, 'week', 'D')
    expect(() => reopenGoal(g, first)).toThrow(GoalLimitError)
  })
})
