import { lazy, type ComponentType } from 'react'

function sheet<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  type Module = { default: T }
  let pending: Promise<Module> | undefined, ready: Module | undefined
  const preload = () => pending ??= load().then(module => { ready = module; return module })
  const component = lazy(() => ready ? { then: (resolve: (module: Module) => void) => resolve(ready!) } as unknown as Promise<Module> : preload())
  return Object.assign(component, { preload })
}
export const sheets = {
  'why': sheet(() => import('../screens/today/WhySheet')),
  'share': sheet(() => import('../screens/today/ShareSheet')),
  'rate': sheet(() => import('../screens/today/RateSheet')),
  'find-day': sheet(() => import('../screens/plan/FindDaySheet')),
  'date': sheet(() => import('../screens/plan/DateSheet')),
  'dates': sheet(() => import('../screens/plan/DatesSheet')),
  'goal': sheet(() => import('../screens/plan/GoalSheet')),
  'review': sheet(() => import('../screens/plan/ReviewSheet')),
  'chapter': sheet(() => import('../screens/plan/ChapterSheet')),
  'person': sheet(() => import('../screens/people/PersonSheet')),
  'contacts': sheet(() => import('../screens/people/ContactsSheet')),
  'reach': sheet(() => import('../screens/people/ReachSheet')),
  'note': sheet(() => import('../screens/people/NoteSheet')),
  'follow-up': sheet(() => import('../screens/people/FollowUpSheet')),
  'meeting': sheet(() => import('../screens/meetings/MeetingSheet')),
  'prep': sheet(() => import('../screens/meetings/PrepSheet')),
  'debrief': sheet(() => import('../screens/meetings/DebriefSheet')),
  'calendar-in': sheet(() => import('../screens/meetings/CalendarInSheet')),
  'lunar-birthday': sheet(() => import('../screens/welcome/LunarBirthdaySheet')),
  'two-birthdays': sheet(() => import('../screens/welcome/TwoBirthdaysSheet')),
  'where': sheet(() => import('../screens/me/WhereSheet')),
  'hours': sheet(() => import('../screens/me/HoursSheet')),
  'work': sheet(() => import('../screens/me/WorkSheet')),
  'look': sheet(() => import('../screens/me/LookSheet')),
  'clock': sheet(() => import('../screens/me/ClockSheet')),
  'words': sheet(() => import('../screens/me/WordsSheet')),
  'restore': sheet(() => import('../screens/me/RestoreSheet')),
  'delete-all': sheet(() => import('../screens/me/DeleteAllSheet')),
  'ai': sheet(() => import('../screens/me/AiSheet')),
  'server': sheet(() => import('../screens/me/ServerSheet')),
  'chart': sheet(() => import('../screens/charts/ChartSheet')),
  'calendar-out': sheet(() => import('../screens/mornings/CalendarOutSheet')),
  'ask-more': sheet(() => import('../screens/ask/AskMoreSheet')),
  'calendar-app': sheet(() => import('./CalendarAppSheet')),
  'install': sheet(() => import('./InstallSheet')),
}
export type SheetName = keyof typeof sheets
export const SHEET_NAMES = Object.keys(sheets) as SheetName[]
export function warmSheets(): void {
  const warm = () => { for (const sheet of Object.values(sheets)) void sheet.preload().catch(() => {}) }
  if (window.requestIdleCallback) window.requestIdleCallback(warm)
  else setTimeout(warm, 1)
}
