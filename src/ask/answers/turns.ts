// A few answers have two or three wordings. The first comes first, then the next one that was not said last.
import { lastAnswer } from '../context'
import type { AppData } from '../../types'

/** Where in `texts` the wording comes that follows the last one said; the first when none of them was said. */
export function turnOf(texts: readonly string[], data: AppData): number {
  const said = lastAnswer(data)?.text ?? '', at = texts.findIndex(text => said.startsWith(text))
  return at < 0 ? 0 : (at + 1) % texts.length
}
