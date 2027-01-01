import { Button, Chips, Sheet } from '../../parts'
import { deviceWord } from '../../lib/device'
import type { SheetProps } from '../../lib/sheet'
import { setTheme, useTheme, type ThemeChoice } from '../../lib/theme'
import { likeMine } from './say'

/** A tap works at once, so there is nothing to save. */
export default function LookSheet({ close }: SheetProps) {
  const choice = useTheme(), options = [{ value: 'system', label: likeMine(deviceWord()) }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]
  return <Sheet title="Light or dark" onClose={close} foot={<Button wide onClick={close}>Done</Button>}>
    <Chips label="Light or dark" value={choice} options={options} onChange={([value]) => setTheme(value as ThemeChoice)} />
  </Sheet>
}
