import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function MineSheet({ close }: SheetProps) {
  return <Sheet title="Notes and reminders" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
