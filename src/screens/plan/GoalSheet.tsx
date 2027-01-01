import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function GoalSheet({ close }: SheetProps) {
  return <Sheet title="One thing to finish" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
