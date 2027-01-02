import { useMemo } from 'react'
import { Icon, OpenRow, Section, Sheet } from '../../parts'
import { clearChat, send } from '../../ask/chat'
import { examplesFor } from '../../ask/starters'
import { useNow } from '../../lib/now'
import { closeSheet, openSheet, type SheetProps } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { goTo, readRoute } from '../../router'
import { useApp } from '../../state/store'
import { aiSub } from '../me/say'

/** What else GURU can do. A line is asked at once, wherever the sheet was opened. */
export default function AskMoreSheet({ close }: SheetProps) {
  const data = useApp(), now = useNow()
  const groups = useMemo(() => examplesFor(data, now), [data, now])
  const ask = (line: string) => {
    // Closing goes one step back later, so the page that should show the answer is asked for after it, and the question goes in on top of that.
    closeSheet()
    if (readRoute().name !== 'ask') goTo({ name: 'ask', about: null })
    send(line, readRoute().name === 'ask' ? undefined : null)
  }
  const clear = () => {
    const result = clearChat()
    if (result.ok) close()
    tell(result, 'Conversation cleared.')
  }
  return <Sheet title="What else GURU can do" onClose={close}
    foot={data.chat.length ? <button type="button" className="g-link g-del" onClick={clear}><Icon name="trash" small />Clear this conversation</button> : undefined}>
    <p>Tap a line to try it.</p>
    {groups.map(group => <Section key={group.title} title={group.title}>
      <div className="g-rows g-egs">{group.lines.map(line => <button key={line} type="button" onClick={() => ask(line)}>{line}</button>)}</div>
    </Section>)}
    <div className="g-rows g-foot"><OpenRow title="AI answers" sub={aiSub(data.settings.ai)} onClick={() => openSheet('ai')} /></div>
  </Sheet>
}
