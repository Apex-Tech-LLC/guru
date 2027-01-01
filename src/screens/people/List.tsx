import { Button, Chip, Icon, LinkButton, PersonMark, SearchInput, type IconName } from '../../parts'
import type { AppData } from '../../types'
import { birthMonthDay } from '../../engine/people'
import { loadSampleAt, clearSample, hasSample } from '../../state/actions'
import { searchPeople, type PersonRow } from '../../reading/people'
import { hrefOf } from '../../router'
import { openSheet } from '../../lib/sheet'
import { readNow } from '../../lib/now'
import { tell } from '../../lib/tell'

export type Group = 'all' | 'work' | 'personal' | 'nobirthday'
export interface Filter { query: string; group: Group }
export const EVERYBODY: Filter = { query: '', group: 'all' }
const GROUPS: { value: Group; label: string }[] = [{ value: 'all', label: 'All' }, { value: 'work', label: 'Work' }, { value: 'personal', label: 'Personal' }, { value: 'nobirthday', label: 'No birthday' }]
const NEED: Record<NonNullable<PersonRow['need']>, IconName> = { meeting: 'clock', birthday: 'gift', 'follow-up': 'check', cold: 'text' }

/** The order of `peopleRows`, narrowed by the words typed and the chip. */
export function visible(data: AppData, rows: PersonRow[], { query, group }: Filter): PersonRow[] {
  const found = query.trim() ? searchPeople(data, query) : null
  const undated = new Set(data.people.filter(p => !birthMonthDay(p)).map(p => p.id))
  return rows.filter(r => (!found || found.has(r.id)) && (group === 'all' || (group === 'nobirthday' ? undated.has(r.id) : r.lens === group)))
}

function PersonLink({ row, current }: { row: PersonRow; current: boolean }) {
  return <a className="g-row g-person" href={hrefOf({ name: 'people', id: row.id })} aria-current={current ? 'true' : undefined}>
    <PersonMark face={row} />
    <span className="g-row-t"><b>{row.name}</b><span>{row.sub}</span>
      {row.need ? <span className="g-live"><Icon name={NEED[row.need]} small />{row.live}</span> : <span>{row.live}</span>}</span>
  </a>
}

/** Somebody who needs nothing has their line in plain words. Nobody yet has a page of its own. */
export function Nobody() {
  return <div className="g-empty">
    <p className="g-voice">Add the first person you deal with this week.</p>
    <p className="g-sub">A name and a role are enough. With a birthday, GURU can also say how they like to be asked.</p>
    <div className="g-btns">
      <Button icon="plus" onClick={() => openSheet('person')}>Add someone</Button>
      <Button kind="quiet" icon="save" onClick={() => openSheet('contacts')}>Import contacts</Button>
    </div>
    <LinkButton icon="right" onClick={() => tell(loadSampleAt(readNow()), 'Sample people are added.')}>Show me with sample people</LinkButton>
  </div>
}

export function List({ data, rows, filter, onFilter, current }: { data: AppData; rows: PersonRow[]; filter: Filter; onFilter(next: Filter): void; current: string | null }) {
  const typed = filter.query.trim()
  return <>
    <SearchInput aria-label="Search people" placeholder="Search people and notes" value={filter.query} onChange={e => onFilter({ ...filter, query: e.target.value })} />
    <div className="g-chips g-filter" role="group" aria-label="Show">
      {GROUPS.map(g => <Chip key={g.value} on={filter.group === g.value} onClick={() => onFilter({ ...filter, group: g.value })}>{g.label}</Chip>)}
    </div>
    {rows.length ? <div className="g-rows">{rows.map(r => <PersonLink key={r.id} row={r} current={r.id === current} />)}</div>
      : <div className="g-empty">
        <p className="g-voice is-s">{typed ? `Nobody matches “${typed}”.` : 'Nobody in this group yet.'}</p>
        {typed && <LinkButton icon="plus" onClick={() => openSheet('person', null, { name: typed })}>Add {typed}</LinkButton>}
      </div>}
    <div className="g-btns g-foot"><LinkButton icon="save" onClick={() => openSheet('contacts')}>Import contacts</LinkButton></div>
    {hasSample(data) && <p className="g-sub g-sample">Some of these people are made up. <LinkButton onClick={() => tell(clearSample(), 'Sample people are removed.')}>Remove them</LinkButton></p>}
  </>
}
