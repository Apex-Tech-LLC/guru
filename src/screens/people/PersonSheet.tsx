import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function PersonSheet({ close }: SheetProps) {
  return <Sheet title="A person" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
