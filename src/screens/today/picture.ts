import type { DayReading } from '../../reading/day'
import type { Settings } from '../../types'
import { curveDay, curveSVG } from '../../parts/curve'
import { formatOf } from '../../lib/format'

export type PictureDay = Pick<DayReading, 'date' | 'key' | 'numeral' | 'weekday' | 'month' | 'moon' | 'lunar' | 'kind' | 'level' | 'say' | 'tide' | 'windows'>
export interface PictureOptions { hours: boolean; ink: string; deep: string; previous: string; clock: Settings['clock'] }
export const pictureWords = (d: PictureDay, hours: boolean) => [
  'GURU', d.weekday, String(d.numeral), d.month, d.lunar, d.kind, d.say,
  hours && d.tide ? 'The curve of the good and careful hours.' : null,
].filter(Boolean).join('. ')

function linesAt(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.trim().split(/\s+/u)) {
    if (line && ctx.measureText(`${line} ${word}`).width > width) { lines.push(line); line = '' }
    if (ctx.measureText(word).width > width) {
      for (const letter of Array.from(word)) {
        if (line && ctx.measureText(line + letter).width > width) { lines.push(line); line = '' }
        line += letter
      }
    } else line += (line ? ' ' : '') + word
  }
  if (line) lines.push(line)
  return lines
}

/** Balance like the leaf's voice type. Every word survives, even an unbroken one. */
export function pictureLines(ctx: CanvasRenderingContext2D, text: string, width: number, height: number, size = 24) {
  let lines: string[] = [], fontSize = size
  for (; fontSize >= 6; fontSize -= .5) {
    ctx.font = `500 ${fontSize}px Faustina`
    lines = linesAt(ctx, text, width)
    if (lines.length * fontSize * 1.18 <= height) break
  }
  let low = width * .5, high = width
  for (let n = 0; n < 12; n++) {
    const mid = (low + high) / 2
    if (linesAt(ctx, text, mid).length > lines.length) low = mid; else high = mid
  }
  return { lines: linesAt(ctx, text, high), size: fontSize }
}

function line(ctx: CanvasRenderingContext2D, text: string, x: number, top: number, height: number) {
  const m = ctx.measureText(text), ascent = m.fontBoundingBoxAscent ?? height * .8, descent = m.fontBoundingBoxDescent ?? height * .2
  ctx.fillText(text, x, top + (height - ascent - descent) / 2 + ascent)
}
function fitLabel(ctx: CanvasRenderingContext2D, text: string, x: number, top: number, width: number, size: number, height: number, weight = 600) {
  let s = size
  do { ctx.font = `${weight} ${s}px Commissioner`; if (ctx.measureText(text).width <= width) break; s -= .5 } while (s > 5)
  line(ctx, text, x, top, height)
}

const torn = [[0,5.3],[6.5,10.7],[11.5,5.3],[18,6.4],[24.5,5.4],[31,10.3],[33.5,5.3],[37,5.8],[45,6.1],[51.5,11.5],[56.5,6.1],[63,9.4],[69.5,3.5],[76,5.6],[78.5,4.2],[82,9],[87,4.8],[93.5,10.6],[100,4.4],[104,8.4],[112,3.8],[120,7],[126.5,7.6],[129,9.7],[133,6.6],[139.5,7],[142,5.8],[144.5,7.8],[148.5,5],[151,10.6],[153.5,4.3],[156,8.2],[160,5.3]]

/** Only the public day enters this painter. People, meetings and birth details have no path in. */
export function drawPicture(ctx: CanvasRenderingContext2D, d: PictureDay, o: PictureOptions, curve?: CanvasImageSource, grain?: CanvasImageSource) {
  ctx.fillStyle = o.ink; ctx.fillRect(0, 0, 360, 450)
  ctx.fillStyle = o.deep; ctx.fillRect(0, 0, 360, 44)
  if (grain) {
    ctx.save(); ctx.globalAlpha = .5; ctx.globalCompositeOperation = 'soft-light'
    ctx.fillStyle = ctx.createPattern(grain, 'repeat')!; ctx.fillRect(0, 44, 360, 406); ctx.restore()
  }
  ctx.fillStyle = o.previous
  ctx.beginPath(); ctx.moveTo(0, 44)
  for (let x = 0; x < 360; x += 160) for (const [a, b] of torn) ctx.lineTo(x + a, 44 + b)
  ctx.lineTo(360, 44); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
  ctx.font = '800 22px Phudu'; ctx.letterSpacing = '.44px'; line(ctx, 'GURU', 20, 11, 22)
  ctx.letterSpacing = '0px'; ctx.textAlign = 'right'; fitLabel(ctx, d.weekday, 340, 10.4, 225, 16, 23.2)
  ctx.textAlign = 'left'; ctx.font = '700 116px Phudu'; ctx.letterSpacing = '-2.9px'; line(ctx, String(d.numeral), 16.52, 70.32, 85.84)
  const numberWidth = ctx.measureText(String(d.numeral)).width, x = 16.52 + numberWidth + 18
  ctx.letterSpacing = '0px'
  const infoHeight = 25 + (d.lunar ? 23.6 : 0) + (d.kind ? 26.6 : 0), infoTop = 156.16 - infoHeight
  fitLabel(ctx, d.month, x, infoTop, 340 - x, 20, 24)
  let kindTop = infoTop + 29
  if (d.lunar) {
    const r = 7, c = x + 8, cy = infoTop + 36.8, k = Math.max(0, Math.min(1, d.moon.lit > 1 ? d.moon.lit / 100 : d.moon.lit))
    ctx.save(); ctx.translate(c, cy); if (!d.moon.waxing) ctx.scale(-1, 1)
    ctx.globalAlpha = .18; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = .8; ctx.lineWidth = 1.25; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.globalAlpha = 1
    if (k > .02) {
      ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2)
      ctx.ellipse(0, 0, Math.max(.001, r * Math.abs(1 - 2 * k)), r, 0, Math.PI / 2, -Math.PI / 2, k < .5)
      ctx.closePath(); ctx.fill()
    }
    ctx.restore(); fitLabel(ctx, d.lunar, x + 23, infoTop + 26, 317 - x, 16, 21.6, 400); kindTop += 23.6
  }
  if (d.kind) {
    const tubeTop = kindTop + 1.8
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x, tubeTop, 9, 18, 4.5); ctx.stroke()
    const level = d.level ?? 0, h = [2.2, 5, 9.7, 18, 18][level]
    ctx.save(); ctx.clip(); ctx.fillRect(x, tubeTop + 18 - h, 9, h); ctx.restore()
    fitLabel(ctx, d.kind, x + 16, kindTop, 324 - x, 16, 21.6)
  }
  const voice = pictureLines(ctx, d.say, 320, o.hours && d.tide ? 112 : 230)
  ctx.font = `500 ${voice.size}px Faustina`; ctx.letterSpacing = `${voice.size * -.006}px`
  voice.lines.forEach((text, i) => line(ctx, text, 20, 176.16 + i * voice.size * 1.18, voice.size * 1.18))
  ctx.letterSpacing = '0px'
  if (o.hours && curve) ctx.drawImage(curve, 0, 300, 360, 150)
}

export function pictureCurve(d: PictureDay, clock: Settings['clock']): string | null {
  if (!d.tide) return null
  const f = formatOf({ clock })
  return curveSVG(curveDay(d.tide, d.windows), {
    W: 360, H: 150, on: true, id: 'picture', now: null,
    formatTime: m => { const t = new Date(`${d.date}T00:00:00`); t.setMinutes(m); return f.time(t).replaceAll('\u00a0', ' ') },
  })
}

export async function renderPicture(canvas: HTMLCanvasElement, d: PictureDay, o: PictureOptions): Promise<Blob> {
  await Promise.all([document.fonts.load('700 116px Phudu'), document.fonts.load('500 24px Faustina'), document.fonts.load('600 16px Commissioner')])
  await document.fonts.ready
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('The picture could not be drawn.')
  canvas.width = 1080; canvas.height = 1350
  ctx.scale(3, 3)
  const svg = o.hours ? pictureCurve(d, o.clock) : null
  const labels: { text: string; x: number; y: number; hour: boolean }[] = []
  let curve: HTMLImageElement | undefined
  if (svg) {
    const doc = new DOMParser().parseFromString(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '), 'image/svg+xml')
    for (const node of doc.querySelectorAll('text')) {
      labels.push({ text: node.textContent ?? '', x: Number(node.getAttribute('x')), y: Number(node.getAttribute('y')), hour: node.classList.contains('is-hour') }); node.remove()
    }
    curve = new Image()
    curve.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(doc).replaceAll('var(--ink)', o.ink))
    await curve.decode()
  }
  const grain = new Image()
  grain.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".82" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 1.100 -.1"/></filter><rect width="180" height="180" filter="url(#n)"/></svg>')
  await grain.decode()
  drawPicture(ctx, d, o, curve, grain)
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'
  for (const label of labels) { ctx.font = `${label.hour ? 450 : 600} 13px Commissioner`; ctx.fillText(label.text, label.x, 300 + label.y) }
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The picture could not be saved.')), 'image/png'))
}
