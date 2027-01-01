import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import * as P from '../parts'
import { Search } from '../parts/search'
import { data, dayAt } from './data'
import type { DayKey } from '../engine/sky'
import type { HourKind, Level } from '../reading/shared'

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="g-part" aria-label={title}>
      <h2 className="g-h">{title}</h2>
      {children}
    </section>
  )
}
function Line({ children }: { children: ReactNode }) {
  return <div className="g-part-l">{children}</div>
}
function Named({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="g-part-n">
      <p className="g-sub">{name}</p>
      {children}
    </div>
  )
}
const at = (date: string, minute: number) => {
  const d = new Date(date + 'T00:00')
  d.setMinutes(minute)
  return d
}
export function DemoLeaf({
  iso,
  title = 'Today',
  now = null,
  onTurnDone,
}: {
  iso: string
  title?: string
  now?: number | null
  onTurnDone?(): void
}) {
  const [date, setDate] = useState(iso),
    [tear, setTear] = useState<Parameters<typeof P.Leaf>[0]['tear']>()
  const d = dayAt(date),
    raw = data.days[date]
  const next = raw.next
  const page = {
    ...d.page,
    children: (
      <>
        <P.Tide {...d} now={now === null ? null : at(date, now)} />
        {next && (
          <div className="g-next">
            <P.Swatch kind={next.kind} />
            <div className="g-next-t">
              <b>{next.when.replace(/(\d) (am|pm)\b/g, '$1\u00a0$2')}</b>
              {`${next.kind === 'best' ? 'Best' : 'Good'} for ${next.title}`}
            </div>
            <P.IconButton
              icon="add"
              label="Add this time to your calendar"
              className="is-on"
              onClick={() => P.toast('Calendar file ready. Open it to add the event.')}
            />
          </div>
        )}
      </>
    ),
  }
  const turn = (n: number) => {
    const next = new Date(date + 'T12:00')
    next.setDate(next.getDate() + n)
    const iso = [
      next.getFullYear(),
      String(next.getMonth() + 1).padStart(2, '0'),
      String(next.getDate()).padStart(2, '0'),
    ].join('-')
    if (!data.days[iso]) return
    setTear({
      page,
      dir: n < 0 ? 'back' : 'on',
      pace: 'step',
      onDone: () => {
        setTear(undefined)
        onTurnDone?.()
      },
    })
    setDate(iso)
  }
  return (
    <div className="g-part-leaf">
      <P.Leaf
        page={page}
        title={title}
        tear={tear}
        onPrev={() => turn(-1)}
        onNext={() => turn(1)}
        onShare={() => P.toast('Share this day')}
      />
    </div>
  )
}
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const inks: [DayKey | 'blank', string, number | null][] = [
  ['mon', 'Monday', 4],
  ['tue', 'Tuesday', 5],
  ['wed', 'Wednesday', 6],
  ['thu', 'Thursday', 7],
  ['fri', 'Friday', 8],
  ['sat', 'Saturday', 9],
  ['sun', 'Sunday', 10],
  ['blank', 'No birthday yet', null],
]
const hours: HourKind[] = ['best', 'good', 'even', 'careful']
function Choices() {
  const [names, setNames] = useState(['Dana']),
    [span, setSpan] = useState('Week'),
    [days, setDays] = useState(weekdays.slice(0, 5)),
    [answer, setAnswer] = useState('Well'),
    [rating, setRating] = useState('Partly')
  return (
    <>
      <P.Chips
        label="People"
        value={names}
        onChange={setNames}
        options={['Dana', 'Minh', 'Someone else'].map((t) => ({
          value: t,
          label: t,
          icon: t === 'Someone else' ? 'search' : undefined,
        }))}
      />
      <P.Segmented
        label="Period"
        value={span}
        onChange={setSpan}
        options={['Week', 'Month', 'Year', 'Life'].map((t) => ({ value: t, label: t }))}
      />
      <P.DayToggles
        label="Days"
        value={days}
        onChange={setDays}
        items={weekdays.map((d) => ({ value: d, short: d[0], full: d }))}
      />
      <P.Answers
        label="How did it go?"
        value={answer}
        onChange={setAnswer}
        options={(['Well', 'Mixed', 'Hard'] as const).map((t, i) => ({
          value: t,
          label: t,
          shape: (['best', 'even', 'careful'] as const)[i],
        }))}
      />
      <P.Answers
        label="Did today match?"
        value={rating}
        onChange={setRating}
        options={['Spot on', 'Partly', 'Not really'].map((t, i) => ({
          value: t,
          label: t,
          shape: ([3, 2, 1] as const)[i],
        }))}
      />
      <P.Legend
        items={['Spot on', 'Partly', 'Not really', 'Not rated'].map((t, i) => ({
          lead: <P.Ring value={([3, 2, 1, 0] as const)[i]} />,
          label: t,
        }))}
      />
    </>
  )
}
function Fields() {
  const [birthday, setBirthday] = useState<string | null>('1990-03-14')
  return (
    <P.Form>
      <P.Field label="Name">
        <P.TextInput defaultValue="Kim Ngo" />
      </P.Field>
      <P.Field label="Company" hint="You can leave this out.">
        <P.TextInput placeholder="Northwind" />
      </P.Field>
      <P.Field label="Email" error="This address is missing its end.">
        <P.TextInput defaultValue="kim@" />
      </P.Field>
      <P.DateField locale="en-GB" label="Birthday" value={birthday} onChange={setBirthday} />
      <P.DateField
        locale="en-GB"
        label="Birthday"
        value="1990-04-31"
        onChange={() => {}}
        error="There is no 31 April. That month has 30 days."
      />
      <div className="g-two">
        <P.Field label="Starts">
          <P.TextInput defaultValue="3:00 pm" />
        </P.Field>
        <P.Field label="Ends">
          <P.TextInput defaultValue="4:00 pm" />
        </P.Field>
      </div>
      <P.Field label="How do you know it?">
        <P.Select defaultValue="They told me">
          <option>They told me</option>
        </P.Select>
      </P.Field>
      <P.Field label="City">
        <P.SearchInput placeholder="Search a city" />
      </P.Field>
      <P.Group label="Where were you born?">
        <div className="g-place">
          <P.Icon name="pin" />
          <span className="g-row-t">
            <b>Hồ Chí Minh City</b>
            <span>Vietnam</span>
          </span>
          <P.IconButton
            icon="edit"
            label="Change the city"
            onClick={() => P.toast('Change the city')}
          />
        </div>
      </P.Group>
      <P.Field label="Note">
        <P.TextArea defaultValue="Priya wants the new numbers as one table." />
      </P.Field>
      <P.Field label="Message">
        <P.TextArea voice rows={2} defaultValue="Hi Linh, you came to mind today." />
      </P.Field>
    </P.Form>
  )
}
function SearchFields() {
  const [city, setCity] = useState('da'),
    [none, setNone] = useState('lang vay'),
    [person, setPerson] = useState('pri'),
    [name, setName] = useState('Kim')
  return (
    <P.Form>
      <P.Group label="City, while you type">
        <Search
          label="City"
          listLabel="Cities"
          value={city}
          onChange={setCity}
          onChoose={(p) => {
            setCity(p)
            P.toast(p)
          }}
          results={['Đà Nẵng', 'Dallas', 'Đà Lạt'].map((n, i) => ({
            id: n,
            value: n,
            title: n,
            sub: ['Vietnam', 'Texas, United States', 'Lâm Đồng, Vietnam'][i],
          }))}
        />
      </P.Group>
      <P.Group label="City, nothing found">
        <Search
          label="City"
          listLabel="Cities"
          value={none}
          onChange={setNone}
          results={[]}
          onChoose={() => {}}
          empty={
            <>
              <p className="g-hint">{`GURU doesn't know “${none}”. Pick the nearest larger town. Within 50 km your chart stays almost the same.`}</p>
              <P.LinkButton
                onClick={() =>
                  document
                    .querySelector<HTMLInputElement>('[aria-label="A place by its position"] input')
                    ?.focus()
                }
              >
                Type in its position
              </P.LinkButton>
            </>
          }
        />
      </P.Group>
      <P.Group label="A place by its position">
        <P.Form>
          <P.Field label="Name">
            <P.TextInput defaultValue="Làng Vây" />
          </P.Field>
          <div>
            <div className="g-two">
              <P.Field label="Latitude">
                <P.TextInput defaultValue="16.58" />
              </P.Field>
              <P.Field label="Longitude">
                <P.TextInput defaultValue="106.63" />
              </P.Field>
            </div>
            <p className="g-hint">
              Press and hold on the place in a map app. It shows both numbers.
            </p>
          </div>
          <P.Field label="Time zone">
            <P.Select defaultValue="Asia/Bangkok">
              <option>Asia/Bangkok</option>
            </P.Select>
          </P.Field>
          <div className="g-btns">
            <P.Button kind="quiet" size="s" onClick={() => P.toast('Làng Vây selected')}>
              Use this place
            </P.Button>
            <P.Button kind="line" size="s" onClick={() => setCity('')}>
              Search again
            </P.Button>
          </div>
        </P.Form>
      </P.Group>
      <P.Group label="Someone else">
        <div className="g-chips">
          <P.Chip>Dana</P.Chip>
          <P.Chip on>Minh</P.Chip>
          <P.Chip>Alex</P.Chip>
          <P.Chip on icon="search">
            Someone else
          </P.Chip>
        </div>
        <Search
          label="Name"
          listLabel="People"
          value={person}
          onChange={setPerson}
          onChoose={() => setPerson('')}
          results={[
            {
              id: 'priya',
              value: 'priya',
              title: 'Priya Natarajan',
              sub: 'Coworker',
              lead: <P.PersonMark face={{ key: 'fri', initials: 'PN' }} size="s" />,
            },
          ]}
        />
      </P.Group>
      <P.Group label="Someone who is not there yet">
        <Search
          label="Name"
          listLabel="People"
          value={name}
          onChange={setName}
          results={[]}
          onChoose={() => {}}
          empty={
            <>
              <p className="g-hint">{`Nobody called “${name}” yet.`}</p>
              <P.LinkButton icon="plus" onClick={() => P.toast(`Add ${name}`)}>
                Add {name}
              </P.LinkButton>
            </>
          }
        />
      </P.Group>
    </P.Form>
  )
}
function DemoRows() {
  const [walk, setWalk] = useState(true),
    [outline, setOutline] = useState(false),
    [before, setBefore] = useState(true),
    [astro, setAstro] = useState(false)
  return (
    <P.Rows>
      <P.OpenRow
        lead={<P.MiniLeaf day="fri" number={8} size="s" />}
        title="Tomorrow"
        sub={<>Steady day. Best 10:20 to 10:50&nbsp;am</>}
        href="#"
      />
      <P.OpenRow
        lead={<P.PersonMark face={{ key: 'mon', initials: 'DW' }} />}
        title="Dana Whitfield"
        sub="Boss at Northwind"
        href="#"
      />
      <P.Row
        lead={<P.Swatch kind="best" />}
        title="3 to 4:20 pm"
        sub="Best for learning from someone senior"
        end={
          <P.IconButton
            icon="add"
            label="Add to calendar"
            onClick={() => P.toast('Calendar file ready. Open it to add the event.')}
          />
        }
      />
      <P.CheckRow
        title="Walk after lunch"
        on={walk}
        onChange={setWalk}
        sub={
          <>
            <P.Dots done={2} of={3} /> 2 of 3 times
          </>
        }
      />
      <P.CheckRow title="Finish the project outline" on={outline} onChange={setOutline} />
      <P.SwitchRow
        title="Before meetings"
        on={before}
        onChange={setBefore}
        sub="30 minutes before, with your prep"
      />
      <P.SwitchRow title="Show astrology terms" on={astro} onChange={setAstro} />
      <P.Row title="8 January 1979" sub="Birthday. They told you" end={<P.Tag>Confirmed</P.Tag>} />
    </P.Rows>
  )
}
function SheetDemo() {
  const [open, setOpen] = useState(false)
  const content = (
    <>
      <P.DraftNote onStartOver={() => P.toast('Started over')} />
      <p>What it holds scrolls, the button below stays.</p>
    </>
  )
  return (
    <>
      <div className="g-sheet">
        <div className="g-sheet-h">
          <h2 className="g-title">Add a meeting</h2>
          <P.IconButton icon="cross" label="Close" onClick={() => setOpen(true)} />
        </div>
        <div className="g-sheet-b">{content}</div>
        <div className="g-sheet-f">
          <P.Button wide onClick={() => setOpen(true)}>
            Save meeting
          </P.Button>
        </div>
      </div>
      {open &&
        createPortal(
          <P.Sheet
            title="Add a meeting"
            onClose={() => setOpen(false)}
            foot={
              <P.Button wide onClick={() => P.toast('Meeting saved.', { action: 'Undo' })}>
                Save meeting
              </P.Button>
            }
          >
            {content}
            <P.Field label="Meeting title">
              <P.TextInput autoFocus />
            </P.Field>
            <P.PlaceField label="City" value={null} onChange={() => {}} />
          </P.Sheet>,
          document.querySelector('.g-app')!,
        )}
    </>
  )
}
export function Kit() {
  const d = data.days[data.today],
    friday = dayAt('2027-01-08'),
    today = dayAt(data.today)
  return (
    <>
      <div className="g-kit">
        <div>
          <Part title="Words">
            <Named name="Title">
              <p className="g-title">One to one with Dana</p>
            </Named>
            <Named name="Heading">
              <p className="g-h">Someone to reach</p>
            </Named>
            <Named name="GURU speaks">
              <p className="g-voice">Three strong days this week: today, Monday and Wednesday.</p>
            </Named>
            <Named name="GURU speaks, in rows and sheets">
              <p className="g-voice is-s">Bring one clear number, then stop talking.</p>
            </Named>
            <Named name="Facts">
              <p>
                Born 14 March 1990, in Hồ Chí Minh City. <b className="g-strong">3 to 4:20 pm</b>
              </p>
            </Named>
            <Named name="Small">
              <p className="g-sub">
                35 days since you talked. Ngày Bính Tuất, tháng Chạp, giờ Thìn.
              </p>
            </Named>
          </Part>
          <Part title="The leaf, and the day left and right of it">
            <div className="g-part-leaves">
              <DemoLeaf iso={data.today} now={848} />
              <DemoLeaf iso="2027-01-21" title="Thursday" />
              <div className="g-part-leaf">
                <P.Leaf
                  page={{
                    ...today.page,
                    day: 'blank',
                    kind: null,
                    say: 'A day for teaching and learning.',
                    children: (
                      <div className="g-ask-in">
                        <P.Button kind="white" wide onClick={() => P.toast('Add your birthday')}>
                          Add your birthday
                        </P.Button>
                        <p>Then the hours here are about you.</p>
                      </div>
                    ),
                  }}
                  title="Today"
                />
              </div>
            </div>
          </Part>
          <Part title="The curve on paper">
            <div className="g-part-t">
              <P.Tide
                {...friday}
                paper
                height={150}
                slot={{ start: at('2027-01-08', 870), end: at('2027-01-08', 900) }}
              />
            </div>
            <div className="g-part-t">
              <P.Tide {...today} paper labels={false} height={72} />
            </div>
          </Part>
          <Part title="A day, filled to its level">
            <Line>
              {([0, 1, 2, 3, 4] as Level[]).map((l) => (
                <P.Cell key={l} level={l} size="day">
                  <b>{l + 7}</b>
                  <small>{l + 1}</small>
                </P.Cell>
              ))}
            </Line>
            <div className="g-month">
              {['past', 'past', 'past', 'today', '', '', ''].map((w, i) => (
                <button
                  type="button"
                  className="g-cell is-date"
                  key={i}
                  data-l={[1, 2, 3, 3, 1, 2, 3][i]}
                  data-when={w}
                  aria-selected={i === 5}
                >
                  <b>{i + 4}</b>
                  {i % 2 ? <i className="g-dot" /> : null}
                  <small>{i + 27}</small>
                </button>
              ))}
            </div>
            <P.Legend
              items={[
                ...([1, 2, 3] as Level[]).map((l, i) => ({
                  lead: <P.Cell level={l} size="key" />,
                  label: ['Slow', 'Steady', 'Strong'][i],
                })),
                { lead: <i className="g-dot is-key" />, label: 'Plans' },
              ]}
            />
            <Line>
              {([0, 1, 2, 3, 4] as Level[]).map((l) => (
                <P.Cell key={l} level={l} />
              ))}
            </Line>
          </Part>
          <Part title="Kinds of hours">
            <P.Legend
              items={hours.map((k, i) => ({
                kind: k,
                label: ['Best', 'Good', 'Ordinary', 'Careful'][i],
              }))}
            />
            <Line>
              {hours.map((k) => (
                <P.Swatch key={k} kind={k} />
              ))}
            </Line>
            <P.KindTag kind="best">Best hour</P.KindTag>
          </Part>
          <Part title="Small leaves and person marks">
            <ul className="g-part-inks">
              {inks.map(([key, name, n]) => (
                <li key={key} data-day={key}>
                  {(['l', 'm', 's'] as const).map((size) => (
                    <P.MiniLeaf key={size} day={key} number={n} size={size} />
                  ))}
                  {(['l', 'm', 's'] as const).map((size) => (
                    <P.PersonMark key={size} face={{ key, initials: 'DW' }} size={size} />
                  ))}
                  <span className="g-sub">{name}</span>
                </li>
              ))}
            </ul>
          </Part>
          <Part title="The moon">
            <Line>
              {[
                [0, true],
                [0.25, true],
                [0.5, true],
                [0.75, true],
                [1, true],
                [0.75, false],
                [0.5, false],
                [0.25, false],
              ].map(([lit, waxing], i) => (
                <P.Moon key={i} lit={+lit} waxing={!!waxing} r={11} />
              ))}
            </Line>
          </Part>
        </div>
        <div>
          <Part title="Buttons">
            <Line>
              <P.Button onClick={() => P.toast('Saved')}>Save</P.Button>
              <P.Button kind="quiet">Cancel</P.Button>
              <P.Button kind="line" icon="trash">
                Delete
              </P.Button>
              <P.Button disabled>Not ready</P.Button>
              <P.Button busy>Looking</P.Button>
            </Line>
            <Line>
              <P.Button size="s">Open prep</P.Button>
              <P.Button kind="quiet" size="s" icon="text">
                Write
              </P.Button>
              <P.Button kind="quiet" size="s" busy>
                Looking
              </P.Button>
            </Line>
            <P.Button wide size="l">
              Next
            </P.Button>
            <div className="g-btns is-fill">
              <P.Button icon="share">Share</P.Button>
              <P.Button kind="quiet" icon="save">
                Save
              </P.Button>
            </div>
            <Line>
              <P.IconButton icon="edit" label="Edit" />
              <P.IconButton icon="plus" label="Add" kind="wash" />
              <P.LinkButton icon="redo">Try another</P.LinkButton>
              <P.LinkButton>Why these</P.LinkButton>
            </Line>
          </Part>
          <Part title="Choices">
            <Choices />
          </Part>
          <Part title="Fields">
            <Fields />
          </Part>
          <Part title="Fields that search">
            <SearchFields />
          </Part>
          <Part title="Rows">
            <DemoRows />
          </Part>
          <Part title="A section, and a card">
            <P.Section
              title="Goals this week"
              end={<P.IconButton icon="plus" label="Add a goal" />}
            >
              <p>What belongs together stands under one heading.</p>
            </P.Section>
            <P.Card>
              <p className="g-strong">GURU can narrow it down</p>
              <p className="g-sub">Up to seven quick questions.</p>
            </P.Card>
            <P.Note lead={<P.MiniLeaf day="sun" number={17} />} title="Sunday, 17 January 2027">
              GURU works it out again every year.
            </P.Note>
            <div className="g-note is-do">
              <P.Icon name="home" />
              <p>
                <b>Put GURU on your home screen</b>Safari deletes what is saved here when you stay
                away for seven days.
              </p>
              <P.Button size="s">Show me how</P.Button>
            </div>
            <P.Trait title="How to ask">Bring one clear number, then stop talking.</P.Trait>
            <P.Fact lead={<P.Icon name="gift" small />}>Dana's birthday</P.Fact>
            <P.Fold title="Go deeper" open>
              <p>What was folded away.</p>
            </P.Fold>
            <P.Fold title="About GURU" />
          </Part>
          <Part title="Do and skip">
            <P.DoSkip do={d.do} skip={d.skip} />
          </Part>
          <Part title="Steps">
            <P.Steps
              items={[
                { icon: 'save', title: 'Save a backup', text: 'One file, on this phone.' },
                {
                  icon: 'share',
                  title: 'Tap Share',
                  text: 'In Safari. Some phones hide it behind the three dots.',
                },
                { icon: 'home', title: 'Choose “Add to Home Screen”' },
              ]}
            />
          </Part>
          <Part title="Nothing here yet">
            <P.Empty
              title="Add the first person you deal with this week."
              text="A name and a role are enough."
            >
              <P.Button icon="plus">Add someone</P.Button>
            </P.Empty>
          </Part>
          <Part title="On its way">
            <Line>
              <P.Wave />
            </Line>
            <div
              className="g-progress"
              role="progressbar"
              aria-valuenow={40}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Reading the file"
            >
              <i style={{ width: '40%' }} />
            </div>
          </Part>
          <Part title="Notes that come and go">
            <div className="g-toast" role="status">
              <span>Minh is removed.</span>
              <button type="button" onClick={() => P.toast('Minh is back.')}>
                Undo
              </button>
            </div>
            <div className="g-toast" role="status">
              <span>A new version is ready.</span>
              <button
                type="button"
                onClick={() => P.toast('A new version is ready.', { action: 'Reload', stay: true })}
              >
                Reload
              </button>
              <button type="button" className="g-toast-x" aria-label="Close">
                <P.Icon name="cross" small />
              </button>
            </div>
            <P.Banner
              title="GURU can't save right now."
              text="This phone is out of space."
              action={<P.Button size="s">Save a backup</P.Button>}
            />
          </Part>
          <Part title="Bars">
            <P.Bar
              title="Plan"
              end={
                <P.Button kind="quiet" size="s" icon="search">
                  Find a day
                </P.Button>
              }
            />
            <P.Bar
              title="Dana"
              back={{ label: 'Back', onClick: () => {} }}
              end={<P.IconButton icon="edit" label="Edit Dana" />}
            />
            <div data-day="wed">
              <P.StepBar step={4} onBack={() => {}} skip={{ label: 'Skip', onClick: () => {} }} />
            </div>
            <P.Tabs
              current="today"
              hrefs={{ today: '#', plan: '#', people: '#', ask: '#', me: '#' }}
            />
          </Part>
          <Part title="A sheet">
            <SheetDemo />
          </Part>
        </div>
      </div>
      <P.ToastHost />
    </>
  )
}
