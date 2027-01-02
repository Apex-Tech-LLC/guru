const plain = (word: string) => word.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
const TITLES = new Set(['dr', 'mr', 'mrs', 'ms', 'miss', 'mx', 'prof', 'professor', 'sir', 'madam'])
const FAMILIES = new Set(['nguyen', 'tran', 'pham', 'hoang', 'huynh', 'phan', 'dang', 'ngo', 'duong', 'dinh', 'truong', 'bui'])
const SHORT_FAMILIES = new Set(['le', 'ho', 'do', 'ly', 'vu', 'vo'])
const CALL_NAMES = new Set(['anh', 'chi', 'em', 'co', 'chu', 'bac', 'ong', 'ba', 'thay', 'cau', 'di', 'uncle', 'aunt', 'auntie', 'grandma', 'grandpa', 'granny', 'cousin', 'coach', 'pastor', 'father', 'sister', 'brother'])

export function firstName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return 'Someone'
  const first = plain(words[0])
  if (TITLES.has(first.replace(/\.$/, ''))) return words.length > 2 ? firstName(words.slice(1).join(' ')) : words.join(' ')
  if (CALL_NAMES.has(first) && words.length > 1) {
    const rest = words.slice(1)
    if (rest.length === 1 && (FAMILIES.has(plain(rest[0])) || SHORT_FAMILIES.has(plain(rest[0])))) return words[0]
    return `${words[0]} ${firstName(rest.join(' '))}`
  }
  const short = words.length >= 3 || words.some(w => plain(w) !== w.toLowerCase())
  const family = (word: string) => FAMILIES.has(plain(word)) || (short && SHORT_FAMILIES.has(plain(word)))
  return words.length > 1 && family(words[0]) && !family(words[words.length - 1]) ? words[words.length - 1] : words[0]
}

/** How GURU calls somebody: by the first name, or by the whole name when two people share the first one. */
export function callName(people: { name: string }[], who: { name: string }): string {
  const first = plain(firstName(who.name))
  return people.filter(p => plain(firstName(p.name)) === first).length > 1 ? who.name : firstName(who.name)
}

export function possessive(name: string): string {
  return `${name}${/s$/i.test(name) ? "'" : "'s"}`
}
