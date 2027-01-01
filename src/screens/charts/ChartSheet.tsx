import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button, LinkButton, Note, Segmented, Sheet } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { goTo } from '../../router'
import { useApp } from '../../state/store'
import type { Place } from '../../types'
import { baziView, placeViews, tuviView, westernView } from '../../reading/charts'
import { selfReading } from '../../reading/self'
import Western from './Western'
import Tuvi from './Tuvi'
import Bazi from './Bazi'
import Places from './Places'
import '../../styles/screens/charts.css'

function once<T>(read: () => T) {
  let done = false, value: T
  return () => { if (!done) { value = read(); done = true }; return value }
}

const options = [{ value: 'western', label: 'Western' }, { value: 'tuvi', label: 'Tử Vi' }, { value: 'bazi', label: 'BaZi' }, { value: 'places', label: 'Places' }]
export default function ChartSheet({ close, values }: SheetProps) {
  const data = useApp(), birth = data.profile.birth, currentPlace = data.profile.currentPlace
  const [tab, setTab] = useState(() => options.some(o => o.value === values.tab) ? values.tab : 'western')
  const [extra, setExtra] = useState<Place | null>(null), top = useRef<HTMLDivElement>(null)
  const views = useMemo(() => ({
    western: once(() => ({ view: westernView(data), missing: selfReading(data)?.missing ?? null })),
    tuvi: once(() => tuviView(data)), bazi: once(() => baziView(data)),
  }), [birth])
  const places = useMemo(() => once(() => placeViews(data, extra ?? undefined)), [birth, currentPlace, extra])
  const reading = useMemo(() => {
    if (tab === 'tuvi') return { tab, view: views.tuvi() } as const
    if (tab === 'bazi') return { tab, view: views.bazi() } as const
    if (tab === 'places') return { tab, view: places() } as const
    return { tab: 'western', ...views.western() } as const
  }, [tab, views, places])
  useLayoutEffect(() => { top.current?.closest('.g-sheet-b')?.scrollTo({ top: 0, behavior: 'instant' }) }, [tab])
  const findTime = () => goTo({ name: 'welcome', step: birth?.place ? 'find' : 2, edit: true })
  const empty = !birth?.date || birth.dateTier === 'not_public' || reading.tab === 'western' && !reading.view
  return <Sheet title="Your chart" onClose={close}>
    <div ref={top} className="g-chart">
      <Segmented label="Chart" value={tab} onChange={setTab} options={options} />
      {data.profile.sampleBirth && <div className="g-chart-sample"><Note action={<LinkButton href="#/welcome/1">Use my birthday</LinkButton>}>This is the chart of a made-up person.</Note></div>}
      {empty ? <div className="g-empty g-chart-no"><p className="g-voice">Your chart begins with your birthday.</p><Button icon="add" onClick={() => goTo({ name: 'welcome', step: 1, edit: false })}>Add your birthday</Button></div>
        : reading.tab === 'western' && reading.view ? <Western view={reading.view} missing={reading.missing} findTime={findTime} />
        : reading.tab === 'tuvi' ? <Tuvi view={reading.view} findTime={findTime} />
        : reading.tab === 'bazi' && reading.view ? <Bazi view={reading.view} findTime={findTime} />
        : reading.tab === 'places' ? <Places rows={reading.view} extra={extra} onChange={setExtra} hasTime={!!birth?.time && birth.timeTier !== 'not_public'} hasCity={!!birth?.place} findTime={findTime} /> : null}
    </div>
  </Sheet>
}
