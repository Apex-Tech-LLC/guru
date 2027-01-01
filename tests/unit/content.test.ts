import { describe, expect, it } from 'vitest'
import { OPENERS, OPENERS_FOR, MOVES, SKIPS, TOMORROW, type Line } from '../../src/content/day'
import { GOOD_FOR, CAREFUL } from '../../src/content/windows'
import { CYCLES } from '../../src/content/cycles'
import { MILESTONES, CHAPTERS } from '../../src/content/milestones'
import { SIGN } from '../../src/content/signs'
import { TRAITS, TODAY_WITH, PAIR } from '../../src/content/people'
import { FOLLOW_UP_MESSAGES, MEETING_TOPICS, OPENERS_BY_ELEMENT, PREP_DO, PREP_SKIP, MESSAGES, TIMING } from '../../src/content/prep'
import { GLOSSARY, DAY_NAME } from '../../src/content/terms'
import { WHY_DAY, WHY_HOUR } from '../../src/content/why'
import { TURNING, YEAR } from '../../src/content/turning'
import { PLANET_LINES, SLOW_LINES } from '../../src/content/charts'
import { SAY, SHORT_MESSAGES } from '../../src/content/say'
import { CHAT, FEELING, HELP, LOST, NOT_MINE, THANKS, UPSET, WORD } from '../../src/content/talk'
import { hasRomanceWording, withPronouns } from '../../src/engine/framing'
import { pick } from '../../src/content/pick'

type Copy = { id: string; text: string; path: string }
function copy(value: unknown, path: string): Copy[] {
  if (typeof value === 'string') return [{ id: path, text: value, path }]
  if (!value || typeof value !== 'object') return []
  if ('id' in value && 'text' in value) {
    const line = value as Line
    return [{ id: line.id, text: line.text, path }]
  }
  return Object.entries(value).flatMap(([key, child]) => copy(child, `${path}.${key}`))
}

const plain = [
  ...copy({ OPENERS, OPENERS_FOR, MOVES, SKIPS, TOMORROW }, 'day'),
  ...copy({ GOOD_FOR, CAREFUL }, 'windows'),
  ...copy(CYCLES, 'cycles'), ...copy({ MILESTONES, CHAPTERS }, 'life'),
  ...copy(SIGN, 'signs'), ...copy({ TRAITS, TODAY_WITH, PAIR }, 'people'),
  ...copy({ OPENERS_BY_ELEMENT, PREP_DO, PREP_SKIP, MESSAGES, FOLLOW_UP_MESSAGES }, 'prep'),
  ...copy(MEETING_TOPICS.flatMap(topic => topic.lines), 'prep.topics'),
  ...copy(TIMING, 'timing'), ...copy({ WHY_DAY, WHY_HOUR }, 'why'),
  ...copy({ TURNING, YEAR }, 'turning'), ...copy({ PLANET_LINES, SLOW_LINES }, 'charts'),
  ...copy({ SAY, SHORT_MESSAGES }, 'say'), ...copy({ NOT_MINE, UPSET, LOST, THANKS, CHAT, FEELING, WORD, HELP }, 'talk'),
]
const all = [...plain, ...copy({ GLOSSARY, DAY_NAME }, 'terms')]
const kinds = ['strong', 'steady', 'slow'] as const
const targets = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Ascendant', 'Midheaven'] as const
const rulers = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'] as const
const bodies = ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'] as const
const points = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Ascendant', 'Midheaven'] as const
const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'] as const
const situations = ['ask', 'bad-news', 'quiet', 'disagree', 'thanks', 'cares'] as const
const elements = ['Fire', 'Earth', 'Air', 'Water'] as const
const lenses = ['work', 'personal'] as const

// Word boundaries keep ordinary words such as deadline and interface legal.
// Explicit inflections catch past tense and changed stems, not just suffix s.
const banned = /\b(?:energ(?:y|ies|etic|etically|i[sz](?:e[ds]?|ing|ation))|vib(?:e[sd]?|ing)|univers(?:e[sd]?|al(?:ly)?)|cosmic(?:ally)?|align(?:s|ed|ing|ment(?:s)?)?|journey(?:s|ed|ing)?|embrac(?:e[sd]?|ing)|navigat(?:e[sd]?|ing|ion(?:s)?|or(?:s)?)|unlock(?:s|ed|ing)?|harness(?:es|ed|ing)?|manifest(?:s|ed|ing|ation(?:s)?)?|elevat(?:e[sd]?|ing|ion(?:s)?)|empower(?:s|ed|ing|ment(?:s)?)?|tapestr(?:y|ies)|delv(?:e[sd]?|ing)|destin(?:y|ies|ed)|fat(?:e[sd]?|al(?:istic|ism|ly)?)|doom(?:s|ed|ing)?|curs(?:e[sd]?|ing)|bad\s+luck|lean(?:s|ed|ing)?\s+into|(?:hold(?:s|ing)?|held)\s+space|show(?:s|ed|ing|n)?\s+up\s+as|remember(?:s|ed|ing)?\s+that|consider(?:s|ed|ing|ation(?:s)?)?|perfect\s+time\s+to|now\s+is\s+the\s+time|trust(?:s|ed|ing)?\s+the\s+process)\b/i
const jargon = /\b(?:sun|moon|mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto|ascendant|midheaven|aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces|planets?|signs?|houses?|aspects?|transits?|retrogrades?|charts?|conjunctions?|sextiles?|squares?|trines?|oppositions?|zodiac|natal)\b/i
const idioms = /\b(?:bring(?:s|ing)?\s+receipts|big\s+swing|low[ -]hanging|circl(?:e[sd]?|ing)\s+back|touch(?:es|ed|ing)?\s+base|mov(?:e[sd]?|ing)\s+the\s+needle|on\s+the\s+same\s+page|ballparks?|bandwidth|asks|pitch(?:es|ed|ing)?|doubl(?:e[sd]?|ing)\s+down|bit(?:e[sn]?|ing)\s+the\s+bullet|piece\s+of\s+cake|sit(?:s|ting)?\s+still|walk(?:s|ed|ing)?\s+around|g(?:et|ot)(?:s|ting)?\s+a\s+grip)\b/i

function varied(pool: (Line | string)[], label: string) {
  const counts = new Map<string, number>()
  for (const line of pool) {
    const text = typeof line === 'string' ? line : line.text
    const first = text.match(/[\p{L}]+(?:['’][\p{L}]+)*/u)?.[0].toLowerCase() ?? ''
    counts.set(first, (counts.get(first) ?? 0) + 1)
  }
  for (const [word, count] of counts) expect.soft(count, `${label}: ${word}`).toBeLessThanOrEqual(2)
}

describe('copy used by the daily leaf, people and prep', () => {
  it('has complete pools for every route through the content contract', () => {
    expect(Object.keys(MOVES).sort()).toEqual([...targets].sort())
    expect(Object.keys(SKIPS).sort()).toEqual([...targets].sort())
    for (const kind of kinds) {
      expect(OPENERS[kind].length).toBeGreaterThanOrEqual(8)
      expect(TOMORROW[kind].length).toBeGreaterThanOrEqual(10)
      for (const lens of lenses) expect(TODAY_WITH[kind][lens].length).toBeGreaterThanOrEqual(10)
    }
    for (const target of targets) {
      expect(Object.keys(OPENERS_FOR[target]).sort()).toEqual([...kinds].sort())
      for (const kind of kinds) expect(OPENERS_FOR[target][kind].length).toBeGreaterThanOrEqual(3)
      expect(MOVES[target].lean.length).toBeGreaterThanOrEqual(12)
      expect(MOVES[target].ease.length).toBeGreaterThanOrEqual(10)
      expect(SKIPS[target].length).toBeGreaterThanOrEqual(10)
      for (const when of ['work', 'home']) {
        expect(MOVES[target].lean.filter((x) => x.when === when).length, `${target} ${when}`).toBeGreaterThanOrEqual(5)
      }
    }
    expect(Object.keys(GOOD_FOR).sort()).toEqual([...rulers].sort())
    expect(Object.keys(CAREFUL).sort()).toEqual([...rulers].sort())
    for (const ruler of rulers) {
      expect(CAREFUL[ruler].length).toBeGreaterThanOrEqual(6)
      expect(Object.keys(GOOD_FOR[ruler]).sort()).toEqual(['evening', 'home', 'morning', 'work'])
      for (const phrases of Object.values(GOOD_FOR[ruler])) expect(phrases.length).toBeGreaterThanOrEqual(3)
    }
    for (const ruler of ['Jupiter', 'Venus'] as const) for (const slot of ['work', 'evening'] as const)
      expect(GOOD_FOR[ruler][slot].length).toBeGreaterThanOrEqual(8)
    expect(CAREFUL.Saturn.length).toBeGreaterThanOrEqual(18)
    expect(CAREFUL.Mars.length).toBeGreaterThanOrEqual(12)
    expect(Object.keys(CYCLES).sort()).toEqual([...bodies].sort())
    for (const body of bodies) {
      expect(Object.keys(CYCLES[body]).sort()).toEqual([...points].sort())
      for (const point of points) expect(Object.keys(CYCLES[body][point]).sort()).toEqual(['open', 'test'])
    }
    expect(Object.keys(MILESTONES).sort()).toEqual(['jupiter-return', 'saturn-square', 'saturn-opposition', 'saturn-return', 'uranus-square', 'uranus-opposition', 'uranus-return', 'neptune-square', 'pluto-square', 'node-return'].sort())
    expect(CHAPTERS).toHaveLength(13)
    expect(Object.keys(SIGN).sort()).toEqual([...signs].sort())
    for (const sign of signs) expect(Object.keys(SIGN[sign]).sort()).toEqual(['sunLine', 'moonLine', 'risingLine', 'drives', 'settles', 'meets'].sort())
    for (const lines of Object.values(PLANET_LINES)) expect(Object.keys(lines).sort()).toEqual([...signs].sort())
    expect(Object.keys(TRAITS).sort()).toEqual([...situations].sort())
    for (const situation of situations) expect(Object.keys(TRAITS[situation]).sort()).toEqual([...signs].sort())
    expect(Object.keys(PAIR).sort()).toEqual([...points.filter((x) => x !== 'Midheaven'), 'Saturn'].sort())
    for (const pool of [OPENERS_BY_ELEMENT, PREP_DO, PREP_SKIP]) {
      expect(Object.keys(pool).sort()).toEqual([...elements].sort())
      for (const element of elements) for (const lens of lenses) expect(pool[element][lens].length).toBeGreaterThanOrEqual(6)
    }
    for (const lens of lenses) {
      expect(MESSAGES['reach-out'][lens].length).toBeGreaterThanOrEqual(6)
      expect(MESSAGES.birthday[lens].length).toBeGreaterThanOrEqual(5)
    }
    for (const term of [...rulers, 'Uranus', 'Neptune', 'Pluto', 'Ascendant', 'Midheaven', ...signs, 'conjunction', 'sextile', 'square', 'trine', 'opposition']) expect(GLOSSARY[term]).toBeTruthy()
    expect(Object.keys(DAY_NAME).sort()).toEqual(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].sort())
    expect(Object.keys(WHY_DAY).sort()).toEqual([...targets].sort())
    expect(Object.keys(WHY_HOUR).sort()).toEqual([...rulers].sort())
    expect(Object.keys(TURNING).sort()).toEqual(['new-moon', 'full-moon', 'season', 'check-start', 'check-end', 'sun-eclipse', 'moon-eclipse'].sort())
    for (const turn of Object.values(TURNING)) expect(turn.lines.length).toBeGreaterThanOrEqual(6)
    expect(Object.keys(YEAR).sort()).toEqual(['open', 'test', 'mixed', 'quiet'].sort())
    for (const pool of Object.values(YEAR)) expect(pool.length).toBeGreaterThanOrEqual(5)
    expect(Object.keys(TIMING).sort()).toEqual(['best', 'good', 'even', 'careful'].sort())
    for (const pool of Object.values(TIMING)) for (const lens of lenses) expect(pool[lens].length).toBeGreaterThanOrEqual(5)
  })

  it('keeps stable identities, distinct text and only the supported placeholder', () => {
    const ids = new Set<string>()
    const texts = new Set<string>()
    for (const line of all) {
      expect(line.text.trim(), line.path).toBe(line.text)
      expect(line.text.length, line.path).toBeGreaterThan(0)
      expect(ids.has(line.id), `duplicate id ${line.id}`).toBe(false)
      ids.add(line.id)
      const text = line.text.toLowerCase().replace(/[“”]/g, '').replace(/\s+/g, ' ')
      expect(texts.has(text), `duplicate text ${line.path}: ${line.text}`).toBe(false)
      texts.add(text)
      const placeholders = line.path.startsWith('turning.') ? /\{(?:from|until)\}/g : /\{name\}/g
      for (const pronoun of ['she', 'he', 'they'] as const) {
        const text = line.path.startsWith('people.') || line.path.startsWith('prep.') ? withPronouns(line.text, pronoun) : line.text
        expect(text.replace(placeholders, ''), `${line.path}: ${pronoun}`).not.toMatch(/[{}]/)
      }
    }
  })

  it('uses the requested pronouns in every person-specific slot line', () => {
    const cases: [string, string, string, string][] = [
      [TRAITS.ask.Aries.personal, 'making her guess', 'making him guess', 'making them guess'],
      [TRAITS.ask.Leo.personal, 'ask her in particular', 'ask him in particular', 'ask them in particular'],
      [TRAITS['bad-news'].Aquarius.personal, 'telling her how', 'telling him how', 'telling them how'],
      [TRAITS['bad-news'].Pisces.personal, 'if she wants company', 'if he wants company', 'if they want company'],
      [TRAITS.quiet.Cancer.personal, 'whether she wants company', 'whether he wants company', 'whether they want company'],
      [TRAITS.quiet.Aquarius.personal, 'she would find', 'he would find', 'they would find'],
      [TRAITS.quiet.Pisces.personal, 'she can read when she feels ready', 'he can read when he feels ready', 'they can read when they feel ready'],
      [TRAITS.disagree.Cancer.personal, 'why she did it', 'why he did it', 'why they did it'],
      [TRAITS.disagree.Virgo.personal, 'she heard differently', 'he heard differently', 'they heard differently'],
      [TRAITS.thanks.Taurus.personal, 'she can hold', 'he can hold', 'they can hold'],
      [TRAITS.thanks.Aries.personal, 'she helped with', 'he helped with', 'they helped with'],
      [TRAITS.thanks.Gemini.personal, 'after she helped', 'after he helped', 'after they helped'],
      [TRAITS.thanks.Cancer.personal, 'things she does', 'things he does', 'things they do'],
      [TRAITS.thanks.Scorpio.personal, 'she kept', 'he kept', 'they kept'],
      [TRAITS.thanks.Sagittarius.work, 'her suggestion', 'his suggestion', 'their suggestion'],
      [TRAITS.thanks.Sagittarius.personal, 'she recommended', 'he recommended', 'they recommended'],
      [TRAITS.thanks.Capricorn.personal, 'she keeps putting off', 'he keeps putting off', 'they keep putting off'],
      [TRAITS.thanks.Pisces.work, 'her help', 'his help', 'their help'],
      [TRAITS.thanks.Pisces.personal, 'she listened', 'he listened', 'they listened'],
      [TRAITS.cares.Aquarius.personal, 'her own way', 'his own way', 'their own way'],
      [TRAITS.cares.Leo.personal, 'she made', 'he made', 'they made'],
      [TRAITS.cares.Scorpio.personal, 'her private news', 'his private news', 'their private news'],
      [TODAY_WITH.strong.work[4].text, 'let her choose', 'let him choose', 'let them choose'],
      [TODAY_WITH.strong.personal[4].text, 'let her cook', 'let him cook', 'let them cook'],
      [TODAY_WITH.strong.personal[9].text, 'before she asks', 'before he asks', 'before they ask'],
      [TODAY_WITH.steady.work[0].text, 'before she has to ask', 'before he has to ask', 'before they have to ask'],
      [TODAY_WITH.steady.personal[0].text, 'she last mentioned', 'he last mentioned', 'they last mentioned'],
      [TODAY_WITH.steady.personal[6].text, 'her week', 'his week', 'their week'],
      [PREP_DO.Fire.work[5].text, 'she has said yes', 'he has said yes', 'they have said yes'],
      [PREP_DO.Air.personal[0].text, 'she last mentioned', 'he last mentioned', 'they last mentioned'],
      [PREP_DO.Water.personal[1].text, 'if she wants advice', 'if he wants advice', 'if they want advice'],
      [PREP_SKIP.Fire.work[3].text, 'she is still explaining', 'he is still explaining', 'they are still explaining'],
      [PREP_SKIP.Fire.personal[2].text, 'her preference', 'his preference', 'their preference'],
      [PREP_SKIP.Fire.personal[3].text, 'she finds difficult', 'he finds difficult', 'they find difficult'],
      [PREP_SKIP.Air.personal[2].text, 'she finishes one', 'he finishes one', 'they finish one'],
      [PREP_SKIP.Air.personal[5].text, 'she asked for a call', 'he asked for a call', 'they asked for a call'],
    ]
    expect(cases.map(([template]) => template).sort()).toEqual(plain.filter(line => /\{(?:they|them|their)(?: |\})/.test(line.text)).map(line => line.text).sort())
    for (const [template, ...expected] of cases) for (const [i, pronoun] of (['she', 'he', 'they'] as const).entries()) {
      const text = withPronouns(template, pronoun).replaceAll('{name}', () => 'Alex')
      expect(text, `${pronoun}: ${template}`).toContain(expected[i]); expect(text).not.toMatch(/[{}]/)
    }
    expect(TRAITS.ask.Virgo.personal).toContain('remember them')
    expect(PREP_SKIP.Earth.work[1].text).toContain('beside them')
  })

  it('keeps plain copy free of jargon, banned wording and forbidden punctuation', () => {
    for (const line of all) {
      expect(line.text, line.path).not.toMatch(banned)
      expect(line.text, line.path).not.toMatch(idioms)
      expect(line.text, line.path).not.toMatch(/[!—"]|it['’]s\s+not\b[^.]*\bit['’]s\b/i)
    }
    for (const line of plain) expect(line.text, line.path).not.toMatch(jargon)
    for (const line of copy({ OPENERS, OPENERS_FOR, MOVES, SKIPS, TOMORROW }, 'day')) expect(line.text, line.path).not.toContain('?')
  })

  it('fits the narrow leaf and the cycle rows', () => {
    for (const kind of kinds) for (const line of OPENERS[kind]) {
      expect(line.text, line.id).toMatch(/^[^.]+\.$/)
      expect(line.text.split(/\s+/).length, line.id).toBeGreaterThanOrEqual(2)
      expect(line.text.split(/\s+/).length, line.id).toBeLessThanOrEqual(6)
      expect(line.text.length, line.id).toBeLessThanOrEqual(26)
    }
    const moves = Object.values(MOVES).flatMap((x) => [...x.lean, ...x.ease])
    for (const line of [...moves, ...Object.values(SKIPS).flat()]) expect(line.text.length, line.id).toBeLessThanOrEqual(52)
    expect(Object.keys(OPENERS_FOR).sort()).toEqual([...targets].sort())
    // Neutral openers can meet any target of their day kind. Themed ones
    // only meet that same target. Slow days use ease, other days use lean.
    for (const target of targets) for (const kind of kinds) {
      for (const opener of [...OPENERS[kind], ...OPENERS_FOR[target][kind]]) {
        expect(opener.text.length, opener.id).toBeLessThanOrEqual(26)
        expect(opener.text, opener.id).toMatch(/^[^.]+\.$/)
        // Openers name the day. Commands belong in the following move.
        expect(opener.text, opener.id).not.toMatch(/^(?:use|speak|be|stay|go|slow|make|choose|start|take|wear|ask|bring|finish|prepare)\b/i)
        for (const move of MOVES[target][kind === 'slow' ? 'ease' : 'lean']) {
          expect.soft(`${opener.text} ${move.text}`.length, `${opener.id} + ${move.id}`).toBeLessThanOrEqual(68)
          expect.soft(`${opener.text} ${move.text}`.match(/[.!?]/g)?.length, `${opener.id} + ${move.id}`).toBeLessThanOrEqual(2)
        }
      }
    }
    for (const body of Object.values(CYCLES)) for (const point of Object.values(body)) for (const line of Object.values(point)) {
      expect(line.title.length, line.title).toBeLessThanOrEqual(34)
      expect(line.text.length, line.title).toBeLessThanOrEqual(92)
    }
    for (const line of copy(OPENERS_BY_ELEMENT, 'spoken')) {
      expect(line.text, line.path).toMatch(/^“[^{}]+[.?]”$/)
      expect(line.text, line.path).not.toMatch(/\d|thousand|million|budget|dollars|pounds/i)
    }
    for (const line of copy(GOOD_FOR, 'phrases')) expect(line.text.length, line.path).toBeLessThanOrEqual(36)
    for (const line of copy({ WHY_DAY, WHY_HOUR }, 'why')) expect(line.text.length, line.path).toBeLessThanOrEqual(56)
    for (const turn of Object.values(TURNING)) for (const line of turn.lines) expect(line.text.length, line.id).toBeLessThanOrEqual(92)
    for (const pool of Object.values(YEAR)) for (const line of pool) expect(line.text.length, line.id).toBeLessThanOrEqual(110)
    for (const line of copy(TIMING, 'timing')) {
      expect(line.text.length, line.path).toBeLessThanOrEqual(84)
      expect(line.text, line.path).not.toMatch(/move|reschedul|cancel|postpon/i)
    }
  })

  it('varies the first word within each selectable pool', () => {
    for (const [name, pools] of Object.entries({ SKIPS, CAREFUL })) {
      for (const [key, pool] of Object.entries(pools)) varied(pool, `${name}.${key}`)
    }
    for (const [target, pools] of Object.entries(MOVES)) for (const [kind, pool] of Object.entries(pools)) varied(pool, `MOVES.${target}.${kind}`)
    for (const [kind, pools] of Object.entries(TODAY_WITH)) for (const lens of lenses) varied(pools[lens], `TODAY_WITH.${kind}.${lens}`)
    for (const [name, pools] of Object.entries({ OPENERS_BY_ELEMENT, PREP_DO, PREP_SKIP, MESSAGES, TIMING })) {
      for (const [key, pool] of Object.entries(pools)) for (const lens of lenses) varied(pool[lens], `${name}.${key}.${lens}`)
    }
    for (const [situation, pool] of Object.entries(TRAITS)) for (const lens of lenses) varied(Object.values(pool).map((x) => x[lens]), `TRAITS.${situation}.${lens}`)
    for (const [sign, pool] of Object.entries(SIGN)) varied(Object.values(pool), `SIGN.${sign}`)
    for (const [kind, pool] of Object.entries(TURNING)) varied(pool.lines, `TURNING.${kind}`)
    for (const [kind, pool] of Object.entries(YEAR)) varied(pool, `YEAR.${kind}`)
    for (const key of ['title', 'text', 'question'] as const) varied(CHAPTERS.map((x) => x[key]), `CHAPTERS.${key}`)
    for (const key of ['past', 'now', 'ahead'] as const) varied(Object.values(MILESTONES).map((x) => x[key]), `MILESTONES.${key}`)
  })

  it('keeps every work lens and work-tagged line safe for workplace people', () => {
    const work = [
      ...copy(Object.values(TRAITS).flatMap((x) => Object.values(x).map((y) => y.work)), 'traits'),
      ...copy(Object.values(PAIR).flatMap((x) => [x.easy.work, x.hard.work]), 'pair'),
      ...Object.values(TODAY_WITH).flatMap((x) => x.work).map((x) => ({ ...x, path: x.id })),
      ...[OPENERS_BY_ELEMENT, PREP_DO, PREP_SKIP, MESSAGES, TIMING].flatMap((pools) => Object.values(pools).flatMap((x) => x.work)).map((x) => ({ ...x, path: x.id })),
      ...Object.values(MOVES).flatMap((x) => [...x.lean, ...x.ease]).filter((x) => x.when !== 'home').map((x) => ({ ...x, path: x.id })),
      ...copy(Object.values(GOOD_FOR).flatMap((x) => x.work), 'hours'),
      ...copy(Object.values(SAY).map((x) => x.work), 'say'), ...copy(SHORT_MESSAGES, 'say.short'),
    ]
    for (const line of work) expect(hasRomanceWording(line.text), line.path).toBe(false)
  })

  it('serves a morning leaf, a person and a spoken opener without duplicate lines', () => {
    const used = new Set<string>()
    const day = 20454
    const opener = pick(OPENERS.strong, 'reader', day, { used })
    const headline = pick(MOVES.Venus.lean, 'reader', day, { when: 'work', used })
    const dos = [0, 1].map(() => pick(MOVES.Venus.lean, 'reader', day, { when: 'work', used }))
    const skips = [0, 1].map(() => pick(SKIPS.Venus, 'reader', day, { when: 'work', used }))
    expect(`${opener.text} ${headline.text}`.length).toBeLessThanOrEqual(68)
    const screen = [opener, headline, ...dos, ...skips]
    expect(new Set(screen.map((x) => x.text)).size).toBe(screen.length)
    const name = 'Alex'
    const person = TRAITS.ask.Capricorn.work.replaceAll('{name}', name)
    expect(person).toBe('Give Alex the number first and the reason second.')
    const spoken = pick(OPENERS_BY_ELEMENT.Earth.work, 'meeting', day).text
    expect(spoken).not.toMatch(/[{}]/)
    expect(hasRomanceWording(`${person} ${spoken}`)).toBe(false)
    for (const kind of kinds) {
      const headlines = Array.from({ length: 120 }, (_, n) => {
        const when = n % 7 < 5 ? 'work' : 'home'
        const line = pick(MOVES.Venus[kind === 'slow' ? 'ease' : 'lean'], 'reader', day + n, { when })
        const number = day + n
        const pool = number % 2 === 0 ? OPENERS[kind] : OPENERS_FOR.Venus[kind]
        return `${pick(pool, 'reader', Math.floor(number / 2)).text} ${line.text}`
      })
      for (let start = 0; start <= headlines.length - 7; start++) {
        expect(new Set(headlines.slice(start, start + 7)).size).toBe(7)
      }
    }
  })
})
