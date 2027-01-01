import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/* Every screen is loaded ahead, so all style files end up on the same page. Two things go wrong then without a sound:
   a rule in one screen's file changes another screen, and a screen leans on a class that only another screen's file
   styles, so it looks different until that one is loaded. What two screens need stands in ui.css, leaf.css or shell.css. */
const root = fileURLToPath(new URL('../../../src/', import.meta.url))
const styles = join(root, 'styles')
const SHARED = ['base', 'ui', 'leaf', 'shell']

/** Classes of a shared file that one screen alone may shape further, and why. */
const LENT: Record<string, string[]> = {
  welcome: ['g-step', 'g-step-l', 'g-step-b'], // the page with a day on top: only Welcome stands on it
  today: ['g-pic'], // the picture of a day, as it is drawn
}

const css = (file: string) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const classesOf = (text: string) => [...text.matchAll(/\.([a-z][\w-]*)/gi)].map(m => m[1])

/** Every selector of a style file, also the ones inside @media and @container. */
function selectors(text: string): string[] {
  const found: string[] = [], open: string[] = []
  let word = ''
  for (const letter of text) {
    if (letter === '{') {
      const head = word.trim()
      word = ''
      if (!head.startsWith('@') && !open.some(at => /^@(keyframes|font-face|property)/.test(at)))
        found.push(...head.split(/,(?![^(]*\))/).map(one => one.trim()))
      open.push(head)
    } else if (letter === '}') { open.pop(); word = '' }
    else if (letter === ';') word = ''
    else word += letter
  }
  return found
}

const screens = readdirSync(join(styles, 'screens')).filter(f => f.endsWith('.css') && f !== 'kit.css').map(f => f.replace('.css', ''))
const rules = Object.fromEntries(screens.map(name => [name, selectors(css(join(styles, 'screens', `${name}.css`)))]))
const shared = new Set(SHARED.flatMap(name => selectors(css(join(styles, `${name}.css`))).flatMap(classesOf)))
const owners = new Map<string, Set<string>>()
for (const name of screens) for (const one of rules[name].flatMap(classesOf)) owners.set(one, (owners.get(one) ?? new Set()).add(name))

function sources(folder: string): string[] {
  return readdirSync(folder).flatMap(name => {
    const path = join(folder, name)
    return statSync(path).isDirectory() ? sources(path) : /\.tsx?$/.test(name) ? [path] : []
  })
}

describe('styles of one screen', () => {
  it('reaches no other screen: every rule names a class that only its own file styles', () => {
    const reach = screens.flatMap(name => [...new Set(rules[name])]
      .filter(one => !classesOf(one).some(c => LENT[name]?.includes(c) || !shared.has(c) && owners.get(c)!.size === 1))
      .map(one => `${name}.css: ${one}`))
    expect(reach).toEqual([])
  })

  it('is complete without another screen: no rule it needs stands in a file it does not load', () => {
    const missing: string[] = []
    for (const folder of [join(root, 'parts'), join(root, 'shell'), ...readdirSync(join(root, 'screens')).map(name => join(root, 'screens', name))]) {
      if (!existsSync(folder) || !statSync(folder).isDirectory()) continue
      const text = sources(folder).map(path => readFileSync(path, 'utf8')).join('\n')
      const loaded = new Set([...text.matchAll(/styles\/screens\/([\w-]+)\.css/g)].map(m => m[1]))
      // A screen that is not built yet has no styles of its own to load.
      if (folder.includes('screens') && !loaded.size) continue
      const used = new Set([...text.matchAll(/[\s"'`](g-[a-z0-9-]+)(?=[\s"'`])/g)].map(m => m[1]))
      // A rule can only apply here when every class it names is used here. One that is shared alone is the other test's.
      for (const name of screens.filter(name => !loaded.has(name))) for (const one of new Set(rules[name])) {
        const own = classesOf(one).filter(c => c.startsWith('g-') && !shared.has(c))
        if (own.length && own.every(c => used.has(c))) missing.push(`${folder.slice(root.length).replaceAll('\\', '/')} needs ${one} of ${name}.css`)
      }
    }
    expect(missing).toEqual([])
  })
})
