import type { IconName } from '../../parts/icons'
export type CalendarDevice = 'ios' | 'phone' | 'google' | 'computer'
const file = 'guru-30-days.ics'
const lists: Record<CalendarDevice, [IconName, string, string][]> = {
  phone: [['save', 'Open the file', `It is in your downloads: ${file}`], ['add', 'Choose your calendar app', 'Then tap “Add all” or “Import”.']],
  ios: [['save', 'Choose “Save to Files”', 'On the page that opens when you tap the button below.'], ['open', 'Open the Files app', `Tap “${file}” there.`], ['add', 'Tap “Add All” at the top', 'Then choose a calendar and tap “Done”.']],
  google: [['save', 'The file goes to your downloads', `It is called ${file}.`], ['bell', 'Choose a calendar in the settings of Google Calendar', 'Under “Event notifications” add one with 0 minutes. Google may leave out the reminders of the file.'], ['open', 'Open “Import & export” there', 'Choose “Select file from your computer”, then the same calendar, then “Import”.']],
  computer: [['save', 'Open the file from your downloads', `It is called ${file}.`], ['add', 'Choose a calendar there', 'Your calendar app asks before it adds anything.']],
}
const hints: Partial<Record<CalendarDevice, string>> = {
  phone: 'Does no calendar app take the file? On a computer Google Calendar does: Settings, then “Import & export”.',
  ios: 'Files shows only text? Mail the file to yourself and tap it there.',
  computer: 'Do you use Outlook in the browser? There choose “Add calendar”, then “Upload from file”.',
}
export function calendarDevice(ios: boolean, device: 'phone' | 'tablet' | 'computer', app: 'ask' | 'google' | 'file'): CalendarDevice {
  return ios ? 'ios' : device !== 'computer' ? 'phone' : app === 'google' ? 'google' : 'computer'
}
export function calendarSteps(device: CalendarDevice, out = false) {
  const list = out && (device === 'ios' || device === 'google') ? lists[device].slice(1) : lists[device]
  return { items: list.map(([icon, title, text]) => ({ icon, title, text })), hint: hints[device], google: out && device === 'google',
    own: 'Put these events in a calendar of their own, for example “GURU”, with notifications on. Then you can hide or delete them all at once.' }
}
