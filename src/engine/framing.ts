import type { Framing, Pronoun, Role } from '../types'

/** Same table the GURU chat uses. Unknown roles are platonic, never romantic. */
const FRAMING_BY_ROLE: Record<string, Framing> = {
  boss: 'workplace',
  coworker: 'workplace',
  report: 'workplace',
  'co-founder': 'workplace',
  cofounder: 'workplace',
  client: 'workplace',
  investor: 'workplace',
  partner: 'romantic',
  dating: 'romantic',
  friend: 'platonic',
  family: 'family',
}

export function framingFor(role: string | undefined): Framing {
  if (!role) return 'platonic'
  return FRAMING_BY_ROLE[role.trim().toLowerCase()] ?? 'platonic'
}

export const ROLE_LABEL: Record<Role, string> = {
  boss: 'Boss',
  coworker: 'Coworker',
  report: 'On your team',
  'co-founder': 'Co-founder',
  client: 'Client',
  investor: 'Investor',
  partner: 'Partner',
  dating: 'Dating',
  friend: 'Friend',
  family: 'Family',
  other: 'Someone you know',
}

export const WORK_ROLES: Role[] = ['boss', 'coworker', 'report', 'co-founder', 'client', 'investor']
export const PERSONAL_ROLES: Role[] = ['friend', 'family', 'partner', 'dating', 'other']

/**
 * Words that must never appear for a workplace person. Matched as whole
 * words, plurals included, case-insensitive.
 */
export const ROMANCE_WORDS = [
  'love',
  'loving',
  'lover',
  'romance',
  'romantic',
  'heart',
  'hearts',
  'date night',
  'dating',
  'couple',
  'couples',
  'chemistry',
  'attraction',
  'attracted',
  'intimacy',
  'intimate',
  'sexual',
  'sex',
  'flirt',
  'flirting',
  'soulmate',
  'passion',
  'passionate',
  'kiss',
  'affection',
  'desire',
  'seduce',
  'sensual',
  'marriage',
]

const ROMANCE_RE = new RegExp(`\\b(${ROMANCE_WORDS.map((w) => w.replace(/\s+/g, '\\s+')).join('|')})(?:s|es)?\\b`, 'i')

export function hasRomanceWording(text: string): boolean {
  return ROMANCE_RE.test(text)
}

export interface Section {
  title: string
  text: string
  kind?: 'romance' | 'work' | 'personal'
  score?: number
}

/**
 * The hard guard. For a workplace person: drops any romance section, drops
 * any score, and replaces any line that slipped through with romance wording.
 * Guard GURU's templates before inserting names or the user's own words.
 */
export function guardSections(sections: Section[], framing: Framing): Section[] {
  if (framing !== 'workplace') {
    if (framing === 'romantic') return sections
    return sections.filter((s) => s.kind !== 'romance')
  }
  return sections
    .filter((s) => s.kind !== 'romance')
    .map((s) => ({
      title: hasRomanceWording(s.title) ? 'Working together' : s.title,
      text: hasRomanceWording(s.text) ? 'Keep it about the work: clear asks, clear dates, short written follow-ups.' : s.text,
      kind: s.kind,
    }))
}

export function guardText(text: string, framing: Framing): string {
  if (framing !== 'workplace') return text
  return hasRomanceWording(text) ? 'Keep it about the work: clear asks, clear dates, short written follow-ups.' : text
}

/** Whether the app may show a closeness score or a couple view at all. */
export function allowsCoupleView(framing: Framing): boolean {
  return framing === 'romantic'
}

export function allowsScore(framing: Framing): boolean {
  return framing !== 'workplace'
}

/** Pronoun words. Default is "they": GURU never guesses from a name. */
export function pronouns(p?: Pronoun) {
  switch (p) {
    case 'she':
      return { subj: 'she', obj: 'her', poss: 'her', Subj: 'She', Poss: 'Her', verbS: 's' }
    case 'he':
      return { subj: 'he', obj: 'him', poss: 'his', Subj: 'He', Poss: 'His', verbS: 's' }
    default:
      return { subj: 'they', obj: 'them', poss: 'their', Subj: 'They', Poss: 'Their', verbS: '' }
  }
}

export function withPronouns(text: string, pronoun?: Pronoun): string {
  const p = pronouns(pronoun)
  const words: Record<string, string> = { they: p.subj, They: p.Subj, them: p.obj, their: p.poss, Their: p.Poss }
  const irregular: Record<string, string> = { have: 'has', are: 'is', were: 'was', do: 'does', "don't": "doesn't", "haven't": "hasn't", "aren't": "isn't" }
  return text.replace(/\{(they|They|them|their|Their)(?: ([a-z]+(?:'[a-z]+)?))?\}/g, (_, slot: string, verb?: string) => {
    if (!verb) return words[slot]
    const singular = irregular[verb] ?? (/[^aeiou]y$/.test(verb) ? verb.slice(0, -1) + 'ies' : /(?:s|x|z|ch|sh|o)$/.test(verb) ? verb + 'es' : verb + 's')
    return `${words[slot]} ${p.verbS ? singular : verb}`
  })
}
