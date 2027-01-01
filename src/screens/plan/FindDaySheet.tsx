import { useMemo, useState } from 'react'
import {
  Button,
  Chips,
  DraftNote,
  Form,
  Group,
  Icon,
  MiniLeaf,
  PickPeople,
  Section,
  Segmented,
  Sheet,
} from '../../parts'
import { datePicks } from '../../reading/plan'
import { peopleRows } from '../../reading/people'
import { framingFor } from '../../engine/framing'
import { firstName } from '../../engine/names'
import { parseIsoDate } from '../../engine/dates'
import type { Purpose } from '../../engine/finddate'
import { useApp } from '../../state/store'
import { useDraft } from '../../state/drafts'
import { openSheet, type SheetProps } from '../../lib/sheet'
import { useNow } from '../../lib/now'
import { addTo } from '../../lib/addTo'
import { Birthday } from './helpers'
import '../../styles/screens/plan.css'
const purposes: { value: Purpose; label: string }[] = [
  'ask',
  'hard-talk',
  'first-meeting',
  'sign',
  'launch',
  'travel',
  'together',
  'start',
  'finish',
].map((value, i) => ({
  value: value as Purpose,
  label: [
    'Ask for something',
    'Have a hard talk',
    'Meet someone new',
    'Sign something',
    'Launch something',
    'Travel',
    'Time together',
    'Start something',
    'Finish something',
  ][i],
}))
export default function FindDaySheet({ close, values }: SheetProps) {
  const data = useApp(),
    now = useNow(),
    [draft, set, clear, left] = useDraft('find-day', {
      purpose: 'ask' as Purpose,
      personId: data.people.some((p) => p.id === values.with)
        ? values.with
        : '',
      days: 30 as 14 | 30 | 90,
    }),
    [selection, select] = useState<string | null>(null)
  const picks = useMemo(
      () => datePicks(data, draft, now),
      [data, draft.purpose, draft.personId, draft.days, +now],
    ),
    people = useMemo(() => peopleRows(data, now), [data, +now]),
    selected = picks.some((p) => p.date === selection)
      ? selection
      : picks[0]?.date
  const person = data.people.find((p) => p.id === draft.personId),
    title = person
      ? `${framingFor(person.role) === 'workplace' ? 'Talk' : 'Time'} with ${firstName(person.name)}`
      : purposes.find((p) => p.value === draft.purpose)!.label
  return (
    <Sheet title="Find a good day" onClose={close}>
      {left && <DraftNote onStartOver={clear} />}
      {!data.profile.birth?.date ? (
        <Birthday />
      ) : (
        <>
          <Form>
            <Group label="What for?">
              <Chips
                label="Purpose"
                options={purposes}
                value={draft.purpose}
                onChange={(v) => {
                  set({ ...draft, purpose: v[0] as Purpose })
                  select(null)
                }}
              />
            </Group>
            <PickPeople
              label="With whom? You can leave this out."
              people={people}
              value={draft.personId ? [draft.personId] : []}
              onChange={(v) => {
                set({ ...draft, personId: v[0] ?? '' })
                select(null)
              }}
            />
            <Group label="How soon?">
              <Segmented
                label="How soon?"
                value={String(draft.days)}
                onChange={(v) => {
                  set({ ...draft, days: Number(v) as 14 | 30 | 90 })
                  select(null)
                }}
                options={[
                  { value: '14', label: '2 weeks' },
                  { value: '30', label: 'A month' },
                  { value: '90', label: '3 months' },
                ]}
              />
            </Group>
          </Form>
          <Section title="Your best three">
            {picks.length ? (
              <ol className="g-rows">
                {picks.map((p) => {
                  const start =
                      p.window?.start ??
                      (() => {
                        const d = parseIsoDate(p.date)
                        d.setHours(0, data.settings.workHours[0] * 60, 0, 0)
                        return d
                      })(),
                    minutes = p.window
                      ? Math.min(
                          60,
                          Math.round((+p.window.end - +p.window.start) / 60000),
                        )
                      : 60,
                    end = new Date(+start + minutes * 60000)
                  return (
                    <li className="g-pickrow" key={p.date}>
                      <MiniLeaf day={p.key} number={p.numeral} />
                      <div>
                        <button
                          type="button"
                          className="g-pickrow-choice"
                          aria-expanded={p.date === selected}
                          onClick={() => select(p.date)}
                        >
                          <span className="g-strong">{p.title}</span>
                          <span className="g-sub">{p.sub}</span>
                          <span className="g-voice is-s">{p.text}</span>
                        </button>
                        {p.date === selected && (
                          <div className="g-btns">
                            <Button
                              size="s"
                              onClick={() =>
                                openSheet('meeting', null, {
                                  at: start.toISOString(),
                                  minutes: String(minutes),
                                  ...(person ? { with: person.id, title } : {}),
                                })
                              }
                            >
                              Plan it
                            </Button>
                            {p.window && (
                              <Button
                                kind="quiet"
                                size="s"
                                icon="add"
                                onClick={() =>
                                  addTo({
                                    uid: `guru-find-${draft.purpose}-${p.date}-${person?.id ?? 'solo'}`,
                                    title,
                                    start,
                                    end,
                                  })
                                }
                              >
                                Add to calendar
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                      {p.date !== selected && (
                        <Icon name="right" small className="g-chev" />
                      )}
                    </li>
                  )
                })}
              </ol>
            ) : (
              <>
                <p className="g-voice is-s">
                  No day fits this plan in that time.
                </p>
                <Button
                  kind="quiet"
                  onClick={() => set({ ...draft, days: 90 })}
                >
                  Look at 3 months
                </Button>
              </>
            )}
          </Section>
        </>
      )}
    </Sheet>
  )
}
