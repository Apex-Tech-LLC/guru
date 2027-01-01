import { Button, Chips, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { setTheme, useTheme, type ThemeChoice } from '../../lib/theme'

const OPTIONS = [{ value: 'system', label: 'Like my phone' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]

/** A tap works at once, so there is nothing to save. */
export default function LookSheet({ close }: SheetProps) {
  const choice = useTheme()
  return <Sheet title="Light or dark" onClose={close} foot={<Button wide onClick={close}>Done</Button>}>
    <Chips label="Light or dark" value={choice} options={OPTIONS} onChange={([value]) => setTheme(value as ThemeChoice)} />
  </Sheet>
}
