import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function CalendarInSheet({ close }: SheetProps) {
  return <Sheet title="Import a calendar" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
