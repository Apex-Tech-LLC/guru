import { Bar, Button } from '../../parts'
import type { ScreenProps } from '../../router'
import { openSheet } from '../../lib/sheet'
export default function Me(_props: ScreenProps<'me'>) {
  return <><Bar title="Me" /><div className="g-view"><p>Your settings will be here.</p><Button kind="quiet" onClick={() => openSheet('look')}>Look</Button></div></>
}
