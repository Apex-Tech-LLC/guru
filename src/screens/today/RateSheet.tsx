import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function RateSheet({ close }: SheetProps) {
  return <Sheet title="Did that day match?" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
