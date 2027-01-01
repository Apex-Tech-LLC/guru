import { useState } from 'react'
import { OpenRow, Rows, Section, SwitchRow, toast } from '../../parts'
import { deviceWord } from '../../lib/device'
import { openSheet } from '../../lib/sheet'
import { tell } from '../../lib/tell'
import { morningsBlocked, turnOffMornings, turnOnMornings, useMorningsOn, useMorningWay, type MorningWay } from '../../pwa/mornings'
import { updateSettings } from '../../state/actions'
import { useApp } from '../../state/store'
import { useNow } from '../../lib/now'
import { calendarAppSub, thirtySub, morningSub, type Device } from './say'

/** The switch row, with nothing but what it is told: the way, whether notes come, whether the browser blocks them. */
export function MorningRow({ way, on, blocked, device, onChange }: { way: MorningWay; on: boolean; blocked: boolean; device: Device; onChange(on: boolean): void }) {
  if (way === 'calendar') return null
  return <SwitchRow title="A note every morning" sub={morningSub(way, blocked, device)} on={on} onChange={onChange} />
}

/** Switches the notes on or off. The browser asks the person in the tap itself, so `turnOnMornings` is the first thing that runs. */
export function useMorningSwitch() {
  const on = useMorningsOn(), [asked, setAsked] = useState<boolean | null>(null)
  const saved = (want: boolean) => {
    const result = updateSettings({ morning: { on: want } })
    if (result.ok) toast(want ? 'Mornings are on.' : 'Mornings are off.')
    else tell(result, '')
  }
  const turn = (want: boolean) => {
    if (asked !== null) return
    setAsked(want)
    if (want) {
      turnOnMornings().catch((): Awaited<ReturnType<typeof turnOnMornings>> => ({ ok: false, why: 'failed' })).then(result => {
        if (result.ok) saved(true)
        // The row itself says that the browser blocks them, so trying again is not what helps
        else toast(result.why === 'denied' ? 'Mornings stay off.' : result.message || 'GURU could not turn mornings on. Try again.')
      }).finally(() => setAsked(null))
    } else turnOffMornings().catch(() => {}).then(() => saved(false)).finally(() => setAsked(null))
  }
  return { on: asked ?? on, turn }
}

/** The row as Me and the server sheet show it. */
export function MorningSwitch() {
  const way = useMorningWay(), { on, turn } = useMorningSwitch()
  return <MorningRow way={way} on={on} blocked={morningsBlocked()} device={deviceWord()} onChange={turn} />
}

export default function Mornings() {
  const data = useApp(), now = useNow()
  return <Section title="Mornings and calendar"><Rows>
    <MorningSwitch />
    <OpenRow title="Put the next 30 days in my calendar" sub={thirtySub(data, now)} onClick={() => openSheet('calendar-out')} />
    <OpenRow title="“Add to calendar” opens" sub={calendarAppSub(data.settings.calendarApp)} onClick={() => openSheet('calendar-app')} />
    <OpenRow title="Import a calendar" sub="From a file" onClick={() => openSheet('calendar-in')} />
  </Rows></Section>
}
