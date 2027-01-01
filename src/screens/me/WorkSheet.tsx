import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function WorkSheet({ close }: SheetProps) {
  return <Sheet title="Your work days" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
