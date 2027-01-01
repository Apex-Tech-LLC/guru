import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function HoursSheet({ close }: SheetProps) {
  return <Sheet title="Hours you are up" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
