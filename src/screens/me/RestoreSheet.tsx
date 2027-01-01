import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function RestoreSheet({ close }: SheetProps) {
  return <Sheet title="Restore a backup" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
