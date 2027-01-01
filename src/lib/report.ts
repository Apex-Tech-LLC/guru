import { getBeta, getData, getStorage, rawData, type StorageHealth } from '../state/store'
import { openDrafts } from '../state/drafts'
import { deviceLabel } from '../services/push'
import { isStandalone } from './device'

const screens: Record<string, string> = {today:'Today', plan:'Plan', people:'People', ask:'Ask', me:'Me', welcome:'Welcome', gate:'Invite', gatehome:'Home screen', app:'GURU'}
const sheets: Record<string, string> = {
  why:'Why this day', share:'Share this day', rate:'Rate this day', 'find-day':'Find a day', date:'Date', dates:'Dates', goal:'Goal', review:'Review', chapter:'Chapter',
  person:'Person', contacts:'Contacts', reach:'Reach out', note:'Note', 'follow-up':'Follow-up', meeting:'Meeting', prep:'Meeting preparation', debrief:'After a meeting', 'calendar-in':'Import a calendar',
  'lunar-birthday':'Lunar birthday', 'two-birthdays':'Two birthdays', where:'Where you are', hours:'Waking hours', work:'Work hours', look:'Appearance', clock:'Clock', words:'Reading style', restore:'Restore a backup', 'delete-all':'Delete everything', ai:'AI', server:'Server', chart:'Charts', 'calendar-out':'Calendar', 'ask-more':'Ask options', 'calendar-app':'Calendar app', install:'Home screen',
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
}
const codeFiles = new Set(['index','App','Boundary','Halt','Recovery', ...Object.values(screens), ...Object.keys(sheets).map(name => name.split('-').map(word => word[0].toUpperCase()+word.slice(1)).join('')+'Sheet')])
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
  /^Minified React error #\d+(?:; visit https:\/\/(?:react.dev\/errors\/\d+|reactjs.org\/docs\/error-decoder.html)[^\s]* for the full message or use the non-minified dev environment for full errors and additional helpful warnings\.)?$/,
]
function values(data: unknown, seen = new Set<object>()): string[] {
  if (typeof data === 'string' || typeof data === 'number') return [String(data).toLowerCase()]
  if (!data || typeof data !== 'object' || seen.has(data)) return []
  seen.add(data)
  return Object.values(data).flatMap(value => values(value, seen))
}
function conflicts(text: string, data: unknown): boolean {
  const saved = values(data)
  return (text.toLowerCase().match(/[\p{L}\p{N}_$]{3,}/gu) ?? []).some(word => saved.some(value => value.includes(word)))
}
function parts(error: unknown, data: unknown): { kind: string; message: string; places: string[] } {
  try {
    const value = error as {name?: unknown; message?: unknown; stack?: unknown} | undefined
    const kind = typeof value?.name === 'string' && kinds.has(value.name) ? value.name : 'Error'
    const message = typeof value?.message === 'string' ? value.message : ''
    const known = harmless.some(form => form.test(message)) && !conflicts(message, data)
    // React's link can have arguments containing user data, so keep just its number.
    const safe = known ? message.startsWith('Minified React error') ? message.match(/^Minified React error #\d+/)![0] : message : ''
    const places: string[] = []
    if (typeof value?.stack === 'string') for (const line of value.stack.split('\n').slice(1)) {
      if (/extension:|moz-extension|chrome-extension/i.test(line)) continue
      const match = /(?:^|[\/ (])(([A-Za-z][A-Za-z0-9]*)(?:-[A-Za-z0-9_-]{8})?\.(?:js|tsx?)):(\d+):(\d+)(?:\)|$)/.exec(line.trim())
      if (match && codeFiles.has(match[2]) && !conflicts(match[1], data)) places.push(`${match[1]}:${match[3]}:${match[4]}`)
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
    standalone:typeof window !== 'undefined' && isStandalone(), online:typeof navigator === 'undefined' || navigator.onLine}
}
const LAST = 'guru.last-error'
let last: unknown
function previous(): unknown {
  if (last) return last
  try { const raw = sessionStorage.getItem(LAST); return raw ? JSON.parse(raw) : undefined } catch { return undefined }
}
/** Five lines, with no address or raw route. Passing a context makes this a pure formatter. */
export function reportText(where: string, error?: unknown, details: ReportContext = context()): string {
  const safe = parts(error ?? previous(), details.data)
  return [
    `GURU ${__APP_VERSION__}, build ${__BUILD_ID__}, ${__BUILD_DATE__}`,
    reportPlace(where),
    safe.message ? `${safe.kind}: ${safe.message}` : safe.kind,
    safe.places.join(', ') || 'No code location',
    `${deviceLabel(details.userAgent)}; ${details.standalone ? 'home screen' : 'browser tab'}; ${details.online ? 'online' : 'offline'}; storage ${details.storage.read}, ${details.storage.write}, ${details.storage.bytes} bytes`,
  ].join('\n')
}
export function rememberError(error: unknown): void {
  const safe = parts(error, context().data)
  last = {name:safe.kind,message:safe.message,stack:'Error\n' + safe.places.join('\n')}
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
