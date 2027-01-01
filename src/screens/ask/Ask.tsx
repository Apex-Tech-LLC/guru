import { Bar, Button } from '../../parts'
import type { ScreenProps } from '../../router'
import { openSheet } from '../../lib/sheet'
export default function Ask(_props: ScreenProps<'ask'>) {
  return <><Bar title="Ask" /><div className="g-view"><p>Days, hours and people will be here.</p><Button kind="quiet" onClick={() => openSheet('ask-more')}>What else GURU can do</Button></div></>
}
