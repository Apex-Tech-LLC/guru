import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function LunarBirthdaySheet({ close }: SheetProps) {
  return <Sheet title="Your lunar birthday" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
