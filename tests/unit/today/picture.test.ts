import { describe, expect, it } from 'vitest'
import { drawPicture, pictureCurve, pictureLines, pictureWords, type PictureDay } from '../../../src/screens/today/picture'

function canvas() {
  const calls: { method: string; args: unknown[] }[] = []
  const state = { font: '', measureText: (s: string) => ({ width: Array.from(s).length * (Number(/([\d.]+)px/.exec(state.font)?.[1]) || 16) * .5 }) }
  const ctx = new Proxy(state, {
    get(target, key) {
      if (key in target) return target[key as keyof typeof target]
      return (...args: unknown[]) => { calls.push({ method: String(key), args }) }
    },
    set(target, key, value) { Object.assign(target, { [key]: value }); return true },
  }) as unknown as CanvasRenderingContext2D
  return { ctx, calls }
}
const day = { date: '2027-01-07', key: 'thu', numeral: 7, weekday: 'Thursday', month: 'January 2027', moon: { lit: 0, waxing: true },
  lunar: '30 tháng 11', kind: 'Strong day', level: 3, say: 'Your mind is quick today. Send the message you have drafted twice.',
  tide: { date: '2027-01-07', from: 7, to: 22, points: [{ m: 420, level: 20 }, { m: 1320, level: 60 }], mean: 40 }, windows: [],
  name: 'Never share this name', meetings: [{ title: 'Private meeting' }], birthDate: '1990-03-14',
} as unknown as PictureDay
const options = { hours: true, ink: '#2a49a7', deep: '#1b358c', previous: '#026662', clock: '12' as const }

describe('the picture someone can send from the day leaf', () => {
  it('draws only the public words, a torn edge, a moon and the shared curve', () => {
    const { ctx, calls } = canvas(), curve = {} as CanvasImageSource
    drawPicture(ctx, day, options, curve)
    const written = calls.filter(c => c.method === 'fillText').map(c => c.args[0] as string)
    expect(written.slice(0, 6)).toEqual(['GURU', 'Thursday', '7', 'January 2027', '30 tháng 11', 'Strong day'])
    expect(written.slice(6).join(' ')).toBe(day.say)
    expect(written.join(' ')).not.toMatch(/Never share|Private meeting|1990/)
    expect(calls.some(c => c.method === 'lineTo')).toBe(true)
    expect(calls.some(c => c.method === 'arc')).toBe(true)
    expect(calls.find(c => c.method === 'drawImage')?.args).toEqual([curve, 0, 300, 360, 150])
    const svg = pictureCurve(day, '24')!
    expect(svg).toContain('viewBox="0 0 360 150"'); expect(svg).toContain('09:00')
    expect(svg).not.toMatch(/Private|<rect x=/)
    expect(pictureWords(day, true)).not.toMatch(/Never share|Private|1990/)
  })
  it('leaves the entire curve out when hours are off', () => {
    const { ctx, calls } = canvas()
    drawPicture(ctx, day, { ...options, hours: false }, {} as CanvasImageSource)
    expect(calls.filter(c => c.method === 'drawImage')).toHaveLength(0)
    expect(pictureWords(day, false)).not.toContain('curve')
  })
  it('balances complete lines and shrinks a long reading without cutting it', () => {
    const { ctx } = canvas(), short = pictureLines(ctx, day.say, 320, 112)
    expect(short).toEqual({ lines: ['Your mind is quick', 'today. Send the message', 'you have drafted twice.'], size: 24 })
    const text = 'Đặng Thị ' + 'A'.repeat(90) + ' Một câu dài được giữ nguyên.'
    const fit = pictureLines(ctx, text, 320, 112)
    expect(fit.size).toBeLessThan(24)
    expect(fit.lines.join('').replaceAll(' ', '')).toBe(text.replaceAll(' ', ''))
    ctx.font = `500 ${fit.size}px Faustina`
    expect(fit.lines.every(line => ctx.measureText(line).width <= 320)).toBe(true)
  })
})
