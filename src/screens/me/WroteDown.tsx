import { OpenRow, Rows, Section } from '../../parts'
import { openSheet } from '../../lib/sheet'
import { useApp } from '../../state/store'
import { datesSub, mineSub } from './say'

export default function WroteDown() {
  const data = useApp()
  return <Section title="What you wrote down"><Rows>
    <OpenRow title="Your notes and reminders" sub={mineSub(data)} onClick={() => openSheet('mine')} />
    <OpenRow title="Dates to remember" sub={datesSub(data.dates)} onClick={() => openSheet('dates')} />
  </Rows></Section>
}
