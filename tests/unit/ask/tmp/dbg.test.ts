import { it } from 'vitest'
import { answer } from '../../../../src/ask/answer'
import { understand } from '../../../../src/ask/understand'
import { contextOf } from '../../../../src/ask/context'
import { inLosAngeles, sam, NOW } from '../check'
it('dbg', () => {
  inLosAngeles()
  const data = sam()
  for (const q of ['Remind me to call the bank tomorrow at 10', 'Grandpa\'s giỗ is 10/12 lunar']) {
    const u = understand(q, contextOf(data, NOW)); console.log(JSON.stringify(u))
    const r = answer(u, data, NOW, 'America/Los_Angeles'); console.log(r.text, r.replies)
  }
})
