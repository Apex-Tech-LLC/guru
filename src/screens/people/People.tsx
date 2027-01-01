import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Bar, Button } from '../../parts'
import { peopleRows } from '../../reading/people'
import { goTo, type ScreenProps } from '../../router'
import { useApp } from '../../state/store'
import { openSheet } from '../../lib/sheet'
import { useNow } from '../../lib/now'
import { EVERYBODY, List, Nobody, visible, type Filter } from './List'
import PersonPage from './PersonPage'

const WIDE = '(min-width: 1080px)'
function useWide(): boolean {
  return useSyncExternalStore(listener => {
    const media = matchMedia(WIDE)
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, () => matchMedia(WIDE).matches, () => false)
}
/** Search and chip stay while the app is open, also after a visit to another tab. */
let kept: Filter = EVERYBODY

export default function People({ route }: ScreenProps<'people'>) {
  const data = useApp(), now = useNow(), wide = useWide()
  const [filter, setFilter] = useState(kept)
  const rows = useMemo(() => peopleRows(data, now), [data, now])
  const shown = useMemo(() => visible(data, rows, filter), [data, rows, filter])
  const known = !!route.id && data.people.some(p => p.id === route.id)
  useEffect(() => { if (route.id && !known) goTo({ name: 'people', id: null }, { replace: true }) }, [route.id, known])
  const open = known ? route.id : wide ? shown[0]?.id ?? null : null
  const narrow = (next: Filter) => { kept = next; setFilter(next) }

  const bar = <Bar title="People" end={<Button kind="quiet" size="s" icon="plus" onClick={() => openSheet('person')}>Add</Button>} />
  const list = <div className="g-view">{data.people.length ? <List data={data} rows={shown} filter={filter} onFilter={narrow} current={wide ? open : null} /> : <Nobody />}</div>
  const page = (id: string) => <PersonPage id={id} wide={wide}
    onBack={() => goTo({ name: 'people', id: null }, { restore: true })}
    onDeleted={() => {
      const at = shown.findIndex(r => r.id === id), next = wide ? shown[at + 1] ?? shown[at - 1] : undefined
      goTo({ name: 'people', id: next?.id ?? null }, { replace: true })
    }} />

  if (!wide) return known ? page(route.id!) : <>{bar}{list}</>
  if (!data.people.length) return <>{bar}{list}</>
  return <div className="g-split"><div className="g-split-a">{bar}{list}</div><div className="g-split-b">{open && page(open)}</div></div>
}
