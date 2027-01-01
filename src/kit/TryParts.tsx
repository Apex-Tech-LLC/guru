import { useState } from 'react'
import { createPortal } from 'react-dom'
import * as P from '../parts'
import { DemoLeaf } from './Kit'
import { data, dayAt } from './data'
import type { Place } from '../types'

export function TryParts() {
  const [sheet, setSheet] = useState(false),
    [city, setCity] = useState<Place | null>(null),
    [people, setPeople] = useState<string[]>([]),
    [birthday, setBirthday] = useState<string | null>(null),
    [optional, setOptional] = useState<string | null>(null),
    [autofocus, setAutofocus] = useState(true),
    [tears, setTears] = useState(0)
  const d = dayAt(data.today)
  return (
    <>
      <div className="g-kit">
        <div>
          <P.Section title="Try the parts">
            <P.Button
              onClick={() => {
                setAutofocus(true)
                setSheet(true)
              }}
            >
              Open sheet
            </P.Button>
            <P.Button
              onClick={() => {
                setAutofocus(false)
                setSheet(true)
              }}
            >
              Open sheet without autofocus
            </P.Button>
            <P.Button onClick={() => setBirthday('2000-02-29')}>Set birthday from outside</P.Button>
            <P.Button
              onClick={() => P.toast('A version is ready.', { action: 'Reload', stay: true })}
            >
              Stay toast
            </P.Button>
            <P.Button onClick={() => P.toast('Short message')}>Short toast</P.Button>
            <P.Button onClick={() => P.toast('With action', { action: 'Undo' })}>
              Action toast
            </P.Button>
            <P.Button busy onClick={() => P.toast('Busy was pressed')}>
              Busy button
            </P.Button>
            <P.Form>
              <P.DateField
                label="Birthday"
                value={birthday}
                onChange={setBirthday}
                birthday="own"
              />
              <p className="g-sub" data-birthday>
                {birthday ?? 'Unfinished'}
              </p>
              <P.DateField
                label="Birthday without a year"
                value={optional}
                onChange={setOptional}
                yearOptional
              />
              <p className="g-sub" data-optional>
                {optional ?? 'Unfinished'}
              </p>
              <P.PlaceField
                label="City"
                value={city}
                onChange={setCity}
                zone="America/Los_Angeles"
              />
              <P.PickPeople
                label="People"
                people={data.people}
                value={people}
                onChange={setPeople}
                multi
                onAdd={(name) => P.toast(`Add ${name}`)}
              />
            </P.Form>
          </P.Section>
          <DemoLeaf iso={data.today} onTurnDone={() => setTears((n) => n + 1)} />
          <p className="g-sub" data-tears>
            {tears} pages turned
          </p>
        </div>
        <div>
          <P.Segmented
            label="Period"
            value={people[0] ?? 'Week'}
            onChange={(v) => setPeople([v])}
            options={['Week', 'Month', 'Year', 'Life'].map((label) => ({ label, value: label }))}
          />
          <P.Tide {...d} paper />
          <P.Tide {...d} paper />
          {sheet &&
            createPortal(
              <P.Sheet
                title="Try a sheet"
                onClose={() => setSheet(false)}
                foot={
                  <P.Button wide onClick={() => P.toast('Above the sheet', { action: 'Undo' })}>
                    Toast above sheet
                  </P.Button>
                }
              >
                <P.Field label="Focus here">
                  <P.TextInput autoFocus={autofocus} />
                </P.Field>
                <P.PlaceField label="City in sheet" value={city} onChange={setCity} />
                <P.Button onClick={() => setSheet(false)}>Done</P.Button>
              </P.Sheet>,
              document.querySelector('.g-app')!,
            )}
        </div>
      </div>
      <P.ToastHost />
    </>
  )
}
