import { lazyPart } from './lazy'

export const sheets = {
  'why': lazyPart(() => import('../screens/today/WhySheet')),
  'share': lazyPart(() => import('../screens/today/ShareSheet')),
  'rate': lazyPart(() => import('../screens/today/RateSheet')),
  'find-day': lazyPart(() => import('../screens/plan/FindDaySheet')),
  'date': lazyPart(() => import('../screens/plan/DateSheet')),
  'dates': lazyPart(() => import('../screens/plan/DatesSheet')),
  'goal': lazyPart(() => import('../screens/plan/GoalSheet')),
  'review': lazyPart(() => import('../screens/plan/ReviewSheet')),
  'chapter': lazyPart(() => import('../screens/plan/ChapterSheet')),
  'person': lazyPart(() => import('../screens/people/PersonSheet')),
  'contacts': lazyPart(() => import('../screens/people/ContactsSheet')),
  'reach': lazyPart(() => import('../screens/people/ReachSheet')),
  'note': lazyPart(() => import('../screens/people/NoteSheet')),
  'follow-up': lazyPart(() => import('../screens/people/FollowUpSheet')),
  'meeting': lazyPart(() => import('../screens/meetings/MeetingSheet')),
  'prep': lazyPart(() => import('../screens/meetings/PrepSheet')),
  'debrief': lazyPart(() => import('../screens/meetings/DebriefSheet')),
  'calendar-in': lazyPart(() => import('../screens/meetings/CalendarInSheet')),
  'lunar-birthday': lazyPart(() => import('../screens/welcome/LunarBirthdaySheet')),
  'two-birthdays': lazyPart(() => import('../screens/welcome/TwoBirthdaysSheet')),
  'where': lazyPart(() => import('../screens/me/WhereSheet')),
  'hours': lazyPart(() => import('../screens/me/HoursSheet')),
  'work': lazyPart(() => import('../screens/me/WorkSheet')),
  'look': lazyPart(() => import('../screens/me/LookSheet')),
  'clock': lazyPart(() => import('../screens/me/ClockSheet')),
  'words': lazyPart(() => import('../screens/me/WordsSheet')),
  'restore': lazyPart(() => import('../screens/me/RestoreSheet')),
  'delete-all': lazyPart(() => import('../screens/me/DeleteAllSheet')),
  'ai': lazyPart(() => import('../screens/me/AiSheet')),
  'server': lazyPart(() => import('../screens/me/ServerSheet')),
  'chart': lazyPart(() => import('../screens/charts/ChartSheet')),
  'calendar-out': lazyPart(() => import('../screens/mornings/CalendarOutSheet')),
  'ask-more': lazyPart(() => import('../screens/ask/AskMoreSheet')),
  'calendar-app': lazyPart(() => import('./CalendarAppSheet')),
  'install': lazyPart(() => import('./InstallSheet')),
}
export type SheetName = keyof typeof sheets
export const SHEET_NAMES = Object.keys(sheets) as SheetName[]
export function warmSheets(): void {
  const warm = () => { for (const sheet of Object.values(sheets)) void sheet.preload().catch(() => {}) }
  if (window.requestIdleCallback) window.requestIdleCallback(warm)
  else setTimeout(warm, 1)
}
