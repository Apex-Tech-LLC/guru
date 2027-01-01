import { Button, Sheet } from '../parts'
import type { SheetProps } from '../lib/sheet'
export default function InstallSheet({ close }: SheetProps) {
  return <Sheet title="Put GURU on your home screen" onClose={close} foot={<Button wide onClick={close}>Close</Button>}><p>Use your browser's menu to add GURU to your home screen.</p></Sheet>
}
