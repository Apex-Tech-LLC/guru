import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function FindDaySheet({ close }: SheetProps) {
  return <Sheet title="Find a day" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
