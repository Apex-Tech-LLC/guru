import type { Answers, TalkIntent } from '../types'
import { feeling } from './feeling'
import { notMine, word } from './outside'
import { danger, health } from './safety'
import { chat, hello, lost, thanks, upset } from './small'

/** Talk, and what GURU does not answer: one answer for each intent. */
export const talk: Answers<TalkIntent> = { danger, health, 'not-mine': notMine, word, feeling, hello, thanks, chat, upset, lost }
