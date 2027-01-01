import { Button, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'

export default function ContactsSheet({ close }: SheetProps) {
  return <Sheet title="Import contacts" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>This part of GURU is being prepared.</p></Sheet>
}
