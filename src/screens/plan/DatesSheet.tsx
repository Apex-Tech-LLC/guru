import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function DatesSheet({ close }: SheetProps) {
  return <Sheet title="Dates to remember" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
