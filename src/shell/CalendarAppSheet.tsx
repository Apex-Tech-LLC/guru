import { useEffect } from 'react'
import { Button, Sheet } from '../parts'
import { chooseCalendar, forgetCalendarItem } from '../lib/addTo'
import { getData } from '../state/store'
import type { SheetProps } from '../lib/sheet'
export default function CalendarAppSheet({ close }: SheetProps) {
  useEffect(() => forgetCalendarItem, [])
  const cancel = () => { forgetCalendarItem(); close() }
  const choose = (app: 'google' | 'file') => {
    chooseCalendar(app)
    if (getData().settings.calendarApp === app) close()
  }
  return <Sheet title="Which calendar app?" onClose={cancel}><div className="g-calendar-choices">
    <Button wide kind="quiet" onClick={() => choose('google')}>Google Calendar</Button>
    <Button wide kind="quiet" onClick={() => choose('file')}>Apple, Outlook or another</Button>
  </div></Sheet>
}
