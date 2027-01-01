import { Button, Chips, Sheet } from '../../parts'
import { deviceWord } from '../../lib/device'
import { formatOf } from '../../lib/format'
import { useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { updateSettings } from '../../state/actions'
import { useApp } from '../../state/store'
import type { Settings } from '../../types'
import { likeMine } from './say'

/** A tap works at once. Under the chips stands the time as it will look. */
export default function ClockSheet({ close }: SheetProps) {
  const { settings } = useApp(), now = useNow(), options = [{ value: 'auto', label: likeMine(deviceWord()) }, { value: '12', label: '12 hours' }, { value: '24', label: '24 hours' }]
  return <Sheet title="Clock" onClose={close} foot={<Button wide onClick={close}>Done</Button>}>
    <Chips label="Clock" value={settings.clock} options={options} onChange={([clock]) => { const result = updateSettings({ clock: clock as Settings['clock'] }); if (!result.ok) tell(result, '') }} />
    <p className="g-sub g-foot">It is {formatOf(settings).time(now)} now.</p>
  </Sheet>
}
