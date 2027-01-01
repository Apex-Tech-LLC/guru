import type { Line, When } from './day'

/**
 * Walk a seeded shuffle by day number. The same order is used on each lap,
 * including at its boundary, so a line waits a full pool before returning.
 * Omitted `when` means generic copy only; work/home opt in to that context.
 * Share `used` for a screen. It records IDs and text to cover overlapping pools.
 * `skip` advances within the same shuffle, for example for Try another.
 * An empty context falls back to the whole pool. An exhausted screen repeats
 * the next line of the walk; only an empty pool or a broken counter throws.
 */
export function pick(
  pool: Line[],
  seed: string,
  dayNumber: number,
  opts: { when?: When; used?: Set<string>; skip?: number } = {},
): Line {
  const skip = opts.skip ?? 0
  if (!Number.isSafeInteger(dayNumber) || !Number.isSafeInteger(skip) || skip < 0) {
    throw new RangeError('pick needs an integer day number and a non-negative integer skip')
  }
  const when = opts.when ?? 'any'
  if (!pool.length) throw new RangeError('No content in this pool')
  const fitting = pool.filter((line) => !line.when || line.when === 'any' || line.when === when)
  const eligible = [...(fitting.length ? fitting : pool)].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

  let state = 2166136261
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619) >>> 0
  }
  // A nonzero xorshift state gives the same shuffle in every JS runtime.
  state ||= 0x9e3779b9
  for (let i = eligible.length - 1; i > 0; i--) {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    const j = (state >>> 0) % (i + 1)
    ;[eligible[i], eligible[j]] = [eligible[j], eligible[i]]
  }

  const size = eligible.length
  const start = (((dayNumber % size) + size) % size + (skip % size)) % size
  for (let offset = 0; offset < size; offset++) {
    const line = eligible[(start + offset) % size]
    if (opts.used?.has(line.id) || opts.used?.has(line.text)) continue
    opts.used?.add(line.id)
    opts.used?.add(line.text)
    return line
  }
  const line = eligible[start]
  opts.used?.add(line.id)
  opts.used?.add(line.text)
  return line
}
