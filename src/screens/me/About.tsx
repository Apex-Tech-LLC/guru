import type { ReactNode } from 'react'
import { Fold, OpenRow, Rows } from '../../parts'
import { deviceWord } from '../../lib/device'
import { reportText } from '../../lib/report'
import { openSheet } from '../../lib/sheet'
import Report from '../../shell/Report'
import { useApp } from '../../state/store'
import { aiSub, serverSub } from './say'

const Link = ({ to, children }: { to: string; children: ReactNode }) => <a className="g-credit" href={to} target="_blank" rel="noopener noreferrer">{children}</a>

/** The fonts, the cities, the planets and the calendar files stand on other people's work. */
function Credits() {
  return <div className="g-sub g-credits">
    <p>Letters: <Link to="https://github.com/duongtrtype/DTPhudu">Phudu</Link>, <Link to="https://github.com/Omnibus-Type/Faustina">Faustina</Link> and <Link to="https://github.com/kosbarts/Commissioner">Commissioner</Link></p>
    <p>All three under the <Link to="https://openfontlicense.org">SIL Open Font License</Link></p>
    <p>Cities: <Link to="https://www.geonames.org/">GeoNames</Link>, under <Link to="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Link></p>
    <p>Planets: <Link to="https://github.com/Anonyfox/celestine">celestine</Link></p>
    <p>Calendar files: <Link to="https://github.com/kewisch/ical.js">ical.js</Link></p>
  </div>
}

export default function About() {
  const { settings } = useApp(), device = deviceWord()
  return <section className="g-sec g-last-s">
    <Fold title="Advanced"><Rows>
      <OpenRow title="AI answers" sub={aiSub(settings.ai)} onClick={() => openSheet('ai')} />
      <OpenRow title="Your own GURU server" sub={serverSub(settings)} onClick={() => openSheet('server')} />
    </Rows></Fold>
    <Fold title="About GURU">
      <p className="g-sub">Version {__APP_VERSION__}. GURU uses astrology to plan time and to think about people. It does not predict events.</p>
      <p className="g-sub g-foot">What you write stays on this {device}. GURU has no account, no ads and no tracking. Something leaves this {device} only when you choose it: a calendar entry, a message, a question to an AI, or your own server.</p>
      <Credits />
      <Report title="Something wrong or missing?" text={() => reportText('me')} />
    </Fold>
  </section>
}
