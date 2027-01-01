/* The app icon: Wednesday's leaf with a G where the date stands, what is left of Tuesday above it, Thursday under the lifted corner.
   node docs/leaf/prototype/icon/icon.mjs writes full.svg, maskable.svg, small.svg, badge.svg beside it. The real app turns them into PNG files in scripts/make-icons.mjs */
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/* Capital G of Phudu 800, 1000 units per em, so no font is needed to draw the icon */
const G = 'M17 -350Q17 -475 61 -555Q106 -635 180 -673Q255 -711 345 -711Q394 -711 433 -702Q472 -693 499 -679Q527 -666 539 -653V-475H518Q508 -493 486 -510Q464 -527 435 -538Q405 -550 370 -550Q315 -550 277 -528Q238 -506 218 -462Q198 -418 198 -349Q198 -284 216 -238Q234 -193 269 -169Q304 -145 354 -145Q361 -145 368 -146Q375 -147 380 -151V-275H260V-427H539V-71Q496 -28 440 -8Q385 11 320 11Q261 11 207 -10Q153 -32 110 -76Q67 -120 42 -188Q17 -256 17 -350Z'
const gee = (cx, cy, h, fill = '#fff') => { const k = h / 722; return `<path transform="translate(${(cx - 278 * k).toFixed(2)} ${(cy + 350 * k).toFixed(2)}) scale(${k.toFixed(5)})" d="${G}" fill="${fill}"/>` }
const INK = '#026662', DEEP = '#02504d', BACK = '#8fc3bf', NEXT = '#2a49a7', PAST = '#954717'

/* A ragged edge. Fixed numbers, so the icon is the same every time it is built */
const RAG = [6, 15, 8, 19, 10, 5, 14, 21, 9, 13, 4, 16, 11, 20, 7, 12, 18, 6, 14]
const torn = (y, k) => `<path d="M0 0H512V${y}${RAG.map((v, i) => `L${(512 - i * 512 / (RAG.length - 1)).toFixed(1)} ${(y + v * k).toFixed(1)}`).join('')}V0Z" fill="${PAST}"/><path d="M0 0H512V${y}H0Z" fill="${DEEP}"/>`
const fall = y => `<linearGradient id="t" x1="0" y1="${y}" x2="0" y2="${y + 46}" gradientUnits="userSpaceOnUse"><stop stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>`
const svg = (body, size = 512) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${body}</svg>`

/* The whole square. iPhone rounds the corners itself (round = 0), everywhere else the corners are ours (round = 112) */
export function full(round = 0) {
  const f = 148, a = 512 - f
  const fold = `C${512 - f * .04} ${512 - f * .62} ${512 - f * .62} ${512 - f * .04} ${a} 512`
  const flap = `M${a} 512C${a + f * .06} ${512 - f * .3} ${a + f * .1} ${512 - f * .62} ${a + f * .03} ${a + f * .03}C${a + f * .4} ${a + f * .1} ${512 - f * .3} ${a + f * .06} 512 ${a}${fold}Z`
  return svg(`<defs><clipPath id="r"><rect width="512" height="512" rx="${round}"/></clipPath><clipPath id="p"><path d="M0 0H512V${a}${fold}H0Z"/></clipPath>
<linearGradient id="u" x1="${a + f * .18}" y1="${a + f * .18}" x2="${512 - f * .3}" y2="${512 - f * .3}" gradientUnits="userSpaceOnUse"><stop stop-color="#fff"/><stop offset=".6" stop-color="${BACK}"/></linearGradient>${fall(104)}
<filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="13"/></filter></defs>
<g clip-path="url(#r)"><path d="M0 0H512V512H0Z" fill="${NEXT}"/><g clip-path="url(#p)"><path d="M0 0H512V512H0Z" fill="${INK}"/><path d="M0 104H512V150H0Z" fill="url(#t)"/><path d="${flap}" transform="translate(-13 -7)" fill="#001a19" fill-opacity=".55" filter="url(#b)"/></g>
${torn(104, 1.15)}${gee(236, 305, 300)}<path d="${flap}" fill="url(#u)"/></g>`)
}
/* Android cuts its own shape out of the picture, down to a circle of 80 percent: strip and letter stay inside */
export const maskable = () => svg(`<defs>${fall(150)}</defs><path d="M0 0H512V512H0Z" fill="${INK}"/><path d="M0 150H512V196H0Z" fill="url(#t)"/>${torn(150, 1.05)}${gee(256, 304, 236)}`)
/* Browser tab: strip and letter, nothing else */
export const small = () => svg(`<path d="M7 0H25Q32 0 32 7V25Q32 32 25 32H7Q0 32 0 25V7Q0 0 7 0Z" fill="${INK}"/><path d="M7 0H25Q32 0 32 7V8H0V7Q0 0 7 0Z" fill="${DEEP}"/>${gee(16, 20, 18.5)}`, 32)
/* One colour, for the small signs at the top of an Android screen: strip line and letter are cut out */
export const badge = () => svg(`<mask id="m"><path d="M0 0H96V96H0Z" fill="#fff"/><path d="M8 25H88V30H8Z" fill="#000"/>${gee(48, 59, 46, '#000')}</mask><rect x="9" y="6" width="78" height="84" rx="13" fill="#fff" mask="url(#m)"/>`, 96)

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [name, svg] of Object.entries({ full, maskable, small, badge })) writeFileSync(new URL(`./${name}.svg`, import.meta.url), svg() + '\n')
}
