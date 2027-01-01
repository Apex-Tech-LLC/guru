import { getBeta, getData, getStorage, rawData, type StorageHealth } from '../state/store'
import { openDrafts } from '../state/drafts'
import { deviceLabel } from '../services/push'
import { isStandalone } from './device'

const screens: Record<string, string> = {today:'Today', plan:'Plan', people:'People', ask:'Ask', me:'Me', welcome:'Welcome', gate:'Invite', gatehome:'Home screen', app:'GURU'}
const sheets: Record<string, string> = {
  why:'Why this day', share:'Share this day', rate:'Rate this day', 'find-day':'Find a day', date:'Date', dates:'Dates', goal:'Goal', review:'Review', chapter:'Chapter',
  person:'Person', contacts:'Contacts', reach:'Reach out', note:'Note', 'follow-up':'Follow-up', meeting:'Meeting', prep:'Meeting preparation', debrief:'After a meeting', 'calendar-in':'Import a calendar',
  'lunar-birthday':'Lunar birthday', 'two-birthdays':'Two birthdays', mine:'Notes and reminders', where:'Where you are', hours:'Waking hours', work:'Work hours', look:'Appearance', clock:'Clock', restore:'Restore a backup', 'delete-all':'Delete everything', ai:'AI', server:'Server', chart:'Charts', 'calendar-out':'Calendar', 'ask-more':'Ask options', 'calendar-app':'Calendar app', install:'Home screen',
}
export function reportPlace(where: string): string {
  const value = where.replace(/^#\//, ''), [path, query = ''] = value.split('?'), [name, id] = path.split('/')
  const sheet = new URLSearchParams(query).get('sheet')?.split(':')[0]
  if (sheet && sheets[sheet]) return `${sheets[sheet]}, sheet`
  if (value === 'people' || name === 'people' && id) return id ? "People, a person's page" : 'People'
  if (sheets[value] && !screens[value]) return `${sheets[value]}, sheet`
  return screens[name] ?? 'GURU'
}
export interface ReportContext {
  data: unknown
  storage: Pick<StorageHealth, 'read' | 'write' | 'bytes'>
  userAgent: string
  standalone: boolean
  online: boolean
  assetsUrl: string
}
const kinds = new Set(['Error','TypeError','ReferenceError','SyntaxError','RangeError','URIError','EvalError','AggregateError','DOMException','PartLoadError'])
const identifier = '[A-Za-z_$][\\w$]*(?:\\.[A-Za-z_$][\\w$]*)*'
const harmless = [
  /^Cannot read (?:properties|property) of (?:null|undefined)(?: \(reading '[A-Za-z_$][\w$]*'\))?$/,
  new RegExp(`^${identifier} is not (?:a function|defined)$`),
  /^null is not an object \(evaluating '[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*'\)$/,
  /^undefined is not an object \(evaluating '[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*'\)$/,
  /^Can't find variable: [A-Za-z_$][\w$]*$/,
  /^can't access property "[A-Za-z_$][\w$]*", [A-Za-z_$][\w$]* is (?:null|undefined)$/,
  /^(?:too much recursion|Maximum call stack size exceeded)$/,
  /^(?:Invalid time value|Invalid array length|Assignment to constant variable\.|Cannot convert undefined or null to object|A part of GURU did not load\.)$/,
  new RegExp(`^${identifier} is not iterable$`),
  /^Cannot access '[A-Za-z_$][\w$]*' before initialization$/,
  /^Cannot destructure property '[A-Za-z_$][\w$]*' of '[A-Za-z_$][\w$]*' as it is (?:undefined|null)\.$/,
  /^(?:Failed to execute 'removeChild' on 'Node': )?The node to be removed is not a child of this node\.$/,
  /^Minified React error #\d+(?:; visit https:\/\/(?:react.dev\/errors\/\d+|reactjs.org\/docs\/error-decoder.html)[^\s]* for the full message or use the non-minified dev environment for full errors and additional helpful warnings\.)?$/,
]
function values(data: unknown, seen = new Set<object>()): string[] {
  if (typeof data === 'string' || typeof data === 'number') return [String(data).toLowerCase()]
  if (!data || typeof data !== 'object' || seen.has(data)) return []
  seen.add(data)
  return Object.values(data).flatMap(value => values(value, seen))
}
function conflicts(text: string, data: unknown): boolean {
  const saved = new Set(values(data).flatMap(value => value.match(/[\p{L}\p{N}_$]+/gu) ?? []))
  return (text.toLowerCase().match(/[\p{L}\p{N}_$]{3,}/gu) ?? []).some(word => saved.has(word))
}
type ErrorParts = { kind: string; message: string; places: string[] }
function codePlace(address: string, assetsUrl: string): string | undefined {
  try {
    const url = new URL(address), assets = new URL(assetsUrl)
    if (url.origin !== assets.origin || url.search || url.hash || !url.pathname.startsWith(assets.pathname)) return
    const file = url.pathname.slice(assets.pathname.length)
    if (/^[A-Za-z0-9_-]+\.js$/.test(file)) return file
  } catch { /* Inline code and foreign addresses are not app scripts. */ }
}
function parts(error: unknown, details: ReportContext): ErrorParts {
  try {
    const value = error as {name?: unknown; message?: unknown; stack?: unknown} | undefined
    const kind = typeof value?.name === 'string' && kinds.has(value.name) ? value.name : 'Error'
    const message = typeof value?.message === 'string' ? value.message : ''
    const known = harmless.some(form => form.test(message)) && !conflicts(message, details.data)
    // React's link can have arguments containing user data, so keep just its number.
    const safe = known ? message.startsWith('Minified React error') ? message.match(/^Minified React error #\d+/)![0] : message : ''
    const places: string[] = []
    if (typeof value?.stack === 'string') for (const line of value.stack.split('\n')) {
      if (/extension:|moz-extension|chrome-extension|\beval\b/i.test(line)) continue
      const match = /(?:^|[\s(@])(https?:\/\/[^\s()]+):(\d+):(\d+)(?:\)|$)/.exec(line.trim())
      const file = match && codePlace(match[1], details.assetsUrl)
      if (file) places.push(`${file}:${match![2]}:${match![3]}`)
      if (places.length === 3) break
    }
    return {kind, message:safe, places}
  } catch { return {kind:'Error',message:'',places:[]} }
}
function context(): ReportContext {
  let data: unknown = null, storage: ReportContext['storage'] = {read:'ok',write:'blocked',bytes:0}
  try {
    const raw = rawData(); let original: unknown = raw
    try { original = JSON.parse(raw ?? 'null') } catch { /* Unreadable text still excludes its own words. */ }
    data = [getData(), getBeta(), original, openDrafts()]; storage = getStorage()
  } catch { /* A report must also work around the whole app. */ }
  return {data, storage, userAgent:typeof navigator === 'undefined' ? '' : navigator.userAgent,
    standalone:typeof window !== 'undefined' && isStandalone(), online:typeof navigator === 'undefined' || navigator.onLine,
    assetsUrl:typeof location === 'undefined' ? '' : new URL('assets/', new URL(import.meta.env.BASE_URL, location.href)).href}
}
const LAST = 'guru.last-error'
let last: ErrorParts | undefined
function previous(): ErrorParts {
  if (last) return last
  try {
    const value = JSON.parse(sessionStorage.getItem(LAST) ?? 'null')
    if (value && kinds.has(value.kind) && typeof value.message === 'string' && Array.isArray(value.places) && value.places.every((place: unknown) => typeof place === 'string' && /^[A-Za-z0-9_-]+\.js:\d+:\d+$/.test(place))) return value
  } catch { /* An older or blocked session has no remembered report. */ }
  return {kind:'Error',message:'',places:[]}
}
/** Five lines, with no address or raw route. Passing a context makes this a pure formatter. */
export function reportText(where: string, error?: unknown, details: ReportContext = context()): string {
  const safe = error === undefined ? previous() : parts(error, details)
  const message = harmless.some(form => form.test(safe.message)) && !conflicts(safe.message, details.data) ? safe.message : ''
  return [
    `GURU ${__APP_VERSION__}, build ${__BUILD_ID__}, ${__BUILD_DATE__}`,
    reportPlace(where),
    message ? `${safe.kind}: ${message}` : safe.kind,
    safe.places.slice(0,3).join(', ') || 'No code location',
    `${deviceLabel(details.userAgent)}; ${details.standalone ? 'home screen' : 'browser tab'}; ${details.online ? 'online' : 'offline'}; storage ${details.storage.read}, ${details.storage.write}, ${details.storage.bytes} bytes`,
  ].join('\n')
}
export function rememberError(error: unknown): void {
  last = parts(error, context())
  try { sessionStorage.setItem(LAST, JSON.stringify(last)) } catch { /* The in-memory report still works. */ }
}
export function startReports(): void {
  window.addEventListener('error', event => {
    if (/ResizeObserver loop|extension:/i.test(event.message + event.filename) || event.message === 'Script error.' && !event.filename) return
    rememberError(event.error ?? new Error(event.message))
  })
  window.addEventListener('unhandledrejection', event => {
    const text = String(event.reason?.stack ?? event.reason?.message ?? event.reason ?? '')
    if (/ResizeObserver loop|(?:chrome|moz)-extension:/i.test(text)) return
    rememberError(event.reason)
  })
}
export async function copyReport(where: string, error?: unknown): Promise<boolean> {
  try { await navigator.clipboard.writeText(reportText(where, error)); return true } catch { return false }
}
