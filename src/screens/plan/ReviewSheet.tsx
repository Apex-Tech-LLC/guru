import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function ReviewSheet({ close }: SheetProps) {
  return <Sheet title="Look back on the week" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
