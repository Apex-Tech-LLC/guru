import { OpenRow, Rows, Section, SwitchRow } from '../../parts'
import type { Settings as SettingsData } from '../../types'
import { deviceWord, keepNote } from '../../lib/device'
import { useNow } from '../../lib/now'
import { openSheet } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { useTheme } from '../../lib/theme'
import { useInstall, useInstalledNow } from '../../pwa/install'
import { updateSettings } from '../../state/actions'
import { useApp } from '../../state/store'
import { clockSub, datesSub, hoursSub, installRow, lookSub, whereSub, workSub } from './say'

/** A switch works at once and needs no toast, only a sentence when it could not be saved. */
function switched(patch: Parameters<typeof updateSettings>[0]) {
  const result = updateSettings(patch)
  if (!result.ok) tell(result, '')
}

export default function Settings() {
  const data = useApp(), now = useNow(), look = useTheme(), install = useInstall(), installed = useInstalledNow(), device = deviceWord()
  const s: SettingsData = data.settings, home = install !== 'installed' && !installed && !keepNote() ? installRow(device) : null
  return <Section title="Settings"><Rows>
    {home && <OpenRow title={home.title} sub={home.sub} onClick={() => openSheet('install')} />}
    <OpenRow title="Where you are now" sub={whereSub(data.profile, now, device)} onClick={() => openSheet('where')} />
    <OpenRow title="Hours you are up" sub={hoursSub(s)} onClick={() => openSheet('hours')} />
    <OpenRow title="Work" sub={workSub(s)} onClick={() => openSheet('work')} />
    <OpenRow title="Dates to remember" sub={datesSub(data.dates)} onClick={() => openSheet('dates')} />
    <OpenRow title="Light or dark" sub={lookSub(look, device)} onClick={() => openSheet('look')} />
    <OpenRow title="Clock" sub={clockSub(s.clock, device)} onClick={() => openSheet('clock')} />
    <SwitchRow title="Vietnamese lunar calendar" on={s.lunar} onChange={lunar => switched({ lunar })} />
    <SwitchRow title="Show astrology terms" on={s.readingStyle === 'astro'} onChange={on => switched({ readingStyle: on ? 'astro' : 'plain' })} />
  </Rows></Section>
}
