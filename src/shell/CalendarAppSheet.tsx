import { Button, Sheet } from '../parts'
import { chooseCalendar } from '../lib/addTo'
import { getData } from '../state/store'
import type { SheetProps } from '../lib/sheet'
export default function CalendarAppSheet({ close, values }: SheetProps) {
  const choose = (app: 'google' | 'file') => {
    chooseCalendar(app, values.add === '1')
    if (getData().settings.calendarApp === app) close()
  }
  return <Sheet title="Which calendar app?" onClose={close}><div className="g-calendar-choices">
    <Button wide kind="quiet" onClick={() => choose('google')}>Google Calendar</Button>
    <Button wide kind="quiet" onClick={() => choose('file')}>Apple, Outlook or another</Button>
  </div></Sheet>
}
