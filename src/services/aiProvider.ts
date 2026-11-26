// Optional live AI for Chat, with the tester's own key. The key stays in this
// browser and is sent only to the provider the tester picked. GURU's own
// grounding (chart, people, goals) is sent as context, already guarded.
import type { AiSettings, AppData } from '../types'
import { point, signOf } from '../engine/astro'
import { isoDate } from '../engine/dates'
import { ROLE_LABEL, framingFor, guardText } from '../engine/framing'
import { activeGoals } from '../engine/goals'
import { findPersonIn } from '../engine/guruCoach'
import { herePlace, myChart } from '../engine/profile'
import { howTheyTick, lastNote } from '../engine/synastry'
import { QUALITY_LABEL, dayWindows, readDay } from '../engine/timing'

export const DEFAULT_MODELS: Record<AiSettings['kind'], string> = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
}

export function groundingFor(data: AppData, now = new Date()): string {
  const lines: string[] = []
  const chart = myChart(data.profile)
  const style = data.settings.readingStyle
  lines.push(`Today is ${isoDate(now)}. The user is ${data.profile.name || 'the user'}.`)
  if (chart) {
    const sun = signOf(point(chart, 'Sun')!.lon).name
    const moon = signOf(point(chart, 'Moon')!.lon).name
    const asc = point(chart, 'Ascendant')
    lines.push(`Chart: Sun ${sun}, Moon ${moon}, rising ${asc ? signOf(asc.lon).name : 'unknown (no birth time)'}.`)
    const day = readDay(chart, now)
    const w = dayWindows(chart, now, herePlace(data.profile), style)
    lines.push(`Today: ${QUALITY_LABEL[day.quality]} (score ${day.score}). Best hour ${w.best?.label ?? 'none'}; careful ${w.careful?.label ?? 'none'}.`)
  }
  for (const p of data.people.slice(0, 20)) {
    const f = framingFor(p.role)
    const note = lastNote(p)
    lines.push(
      `Person: ${p.name} (${ROLE_LABEL[p.role]}, ${f === 'workplace' ? 'WORK ONLY' : f}). ${howTheyTick(p, style).slice(0, 2).join(' ')}${note ? ` Last note: ${note}` : ''}`,
    )
  }
  for (const h of ['week', 'month', 'year', 'life'] as const) {
    const g = activeGoals(data.goals, h)
    if (g.length) lines.push(`Goals (${h}): ${g.map((x) => x.title).join('; ')}`)
  }
  const pulses = [...data.pulses].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3)
  if (pulses.length) lines.push(`Recent day ratings: ${pulses.map((p) => `${p.date} ${p.rating}${p.note ? ` (${p.note})` : ''}`).join(', ')}`)
  return lines.join('\n')
}

export function systemPrompt(data: AppData): string {
  return [
    'You are GURU, a calm, practical timing and relationships coach.',
    data.settings.readingStyle === 'astro'
      ? 'The user likes astrology terms; you may use them, briefly.'
      : 'Use plain English. Do not use astrology jargon unless asked.',
    'Hard rules: for anyone marked WORK ONLY, never mention romance, attraction, love, dating or compatibility scores; give work advice only.',
    'Never guess anyone’s pronouns; use they/them unless given.',
    'If something is not known, say so. Keep replies under 120 words.',
    '',
    groundingFor(data),
  ].join('\n')
}

export async function askAi(ai: AiSettings, data: AppData, message: string, signal?: AbortSignal): Promise<string> {
  const sys = systemPrompt(data)
  const history = data.chat.slice(-8).map((m) => ({ role: m.from === 'user' ? 'user' : 'assistant', text: m.text }))
  let text = ''
  if (ai.kind === 'gemini') {
    const model = ai.model || DEFAULT_MODELS.gemini
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': ai.key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents: [
          ...history.map((h) => ({ role: h.role === 'user' ? 'user' : 'model', parts: [{ text: h.text }] })),
          { role: 'user', parts: [{ text: message }] },
        ],
      }),
      signal,
    })
    if (!res.ok) throw new Error(`The AI service said no (${res.status}). Check the key in Me.`)
    const j = await res.json()
    text = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? ''
  } else {
    const base = (ai.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '')
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${ai.key}` },
      body: JSON.stringify({
        model: ai.model || DEFAULT_MODELS.openai,
        messages: [
          { role: 'system', content: sys },
          ...history.map((h) => ({ role: h.role, content: h.text })),
          { role: 'user', content: message },
        ],
      }),
      signal,
    })
    if (!res.ok) throw new Error(`The AI service said no (${res.status}). Check the key in Me.`)
    const j = await res.json()
    text = j?.choices?.[0]?.message?.content ?? ''
  }
  if (!text.trim()) throw new Error('The AI service sent an empty answer.')
  // The guard runs on AI text too.
  const person = findPersonIn(message, data.people)
  return person ? guardText(text, framingFor(person.role)) : text
}
