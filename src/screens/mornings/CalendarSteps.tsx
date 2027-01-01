import { Button, Steps } from '../../parts'
import { calendarSteps, type CalendarDevice } from './steps'

export default function CalendarSteps({ device, out = false }: { device: CalendarDevice; out?: boolean }) {
  const steps = calendarSteps(device, out)
  return <><Steps items={steps.items} />
    {steps.google && <div className="g-btns g-foot"><Button kind="quiet" size="s" icon="open" onClick={() => window.open('https://calendar.google.com/calendar/u/0/r/settings/export', '_blank', 'noopener')}>Open Google Calendar</Button></div>}
    {steps.hint && <p className="g-sub g-foot">{steps.hint}</p>}<p className="g-sub g-foot">{steps.own}</p></>
}
