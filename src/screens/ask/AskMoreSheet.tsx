import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function AskMoreSheet({ close }: SheetProps) {
  return <Sheet title="What else GURU can do" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
