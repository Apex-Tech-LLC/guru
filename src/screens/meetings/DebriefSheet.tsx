import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function DebriefSheet({ close }: SheetProps) {
  return <Sheet title="How did it go?" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
