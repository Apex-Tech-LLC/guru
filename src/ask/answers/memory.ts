import type { Answers, MemoryIntent } from '../types'
import { back } from './back'
import { charts } from './charts'
import { goals } from './goals'
import { help } from './help'
import { known } from './known'
import { worked } from './worked'

/** What GURU knows and can do: one answer for each intent. */
export const memory: Answers<MemoryIntent> = { back, known, worked, goals, charts, help }
