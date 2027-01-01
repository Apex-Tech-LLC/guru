import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function WhereSheet({ close }: SheetProps) {
  return <Sheet title="Where are you now?" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
