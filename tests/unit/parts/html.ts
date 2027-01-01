export interface Element {
  tag: string
  attrs: Record<string, string>
  children: (Element | string)[]
}
const voids = new Set(
  'area base br col embed hr img input link meta param source track wbr'.split(' '),
)
const decode = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, key: string) =>
    key[0] === '#'
      ? String.fromCodePoint(
          key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : +key.slice(1),
        )
      : ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[key] ?? key),
  )
const text = (s: string) => decode(s).replace(/\s+/g, ' ').trim()
export function readHTML(html: string): Element {
  const root: Element = { tag: 'root', attrs: {}, children: [] },
    stack = [root]
  for (const token of html.match(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g) ?? []) {
    if (token.startsWith('<!--') || token.startsWith('<!')) continue
    if (token.startsWith('</')) {
      stack.pop()
      continue
    }
    if (token.startsWith('<')) {
      const tag = token.match(/^<([\w-]+)/)?.[1].toLowerCase()
      if (!tag) continue
      const node: Element = { tag, attrs: {}, children: [] }
      const attrs = token.slice(tag.length + 1).replace(/\/?\s*>$/, '')
      for (const m of attrs.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
        node.attrs[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '')
      stack.at(-1)!.children.push(node)
      if (!voids.has(tag) && !token.endsWith('/>')) stack.push(node)
    } else if (text(token)) stack.at(-1)!.children.push(text(token))
  }
  return root
}
export function containsDrawing(drawn: Element, built: Element, path = 'root'): void {
  if (drawn.tag !== built.tag) throw Error(`${path}: expected <${drawn.tag}>, got <${built.tag}>`)
  for (const [key, value] of Object.entries(drawn.attrs)) {
    if (
      key === 'id' ||
      key === 'for' ||
      key === 'style' ||
      key === 'tabindex' ||
      key === 'data-now' ||
      (/^(x|y|cx|cy|r|width|height)$/.test(key) && /^-?\d+(\.\d+)?$/.test(value))
    )
      continue
    if (key === 'class') {
      for (const c of value.split(/\s+/).filter(Boolean))
        if (!(built.attrs.class ?? '').split(/\s+/).includes(c))
          throw Error(`${path}: missing class ${c}`)
    } else if (text(built.attrs[key] ?? '') !== text(value))
      throw Error(
        `${path}: ${key} expected ${JSON.stringify(value)}, got ${JSON.stringify(built.attrs[key])}`,
      )
  }
  let index = 0
  for (const expected of drawn.children) {
    let matched = false,
      last: unknown
    while (index < built.children.length) {
      const actual = built.children[index++]
      try {
        if (typeof expected === 'string') {
          if (typeof actual !== 'string' || text(actual) !== text(expected))
            throw Error(
              `${path}: text ${JSON.stringify(expected)}, got ${typeof actual === 'string' ? JSON.stringify(actual) : actual.tag}`,
            )
        } else {
          if (typeof actual === 'string') throw Error(`${path}: expected ${expected.tag}`)
          containsDrawing(expected, actual, `${path}/${expected.tag}`)
        }
        matched = true
        break
      } catch (e) {
        last = e
      }
    }
    if (!matched)
      throw (
        last ?? Error(`${path}: missing ${typeof expected === 'string' ? expected : expected.tag}`)
      )
  }
}
