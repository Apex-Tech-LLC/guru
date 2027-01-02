import { useId, useRef, useState } from 'react'
import {
  Button,
  Check,
  DraftNote,
  Field,
  Form,
  Group,
  LinkButton,
  Note,
  OpenRow,
  PickPeople,
  Segmented,
  Select,
  Sheet,
  TextInput,
} from '../../parts'
import { useApp } from '../../state/store'
import { useDraft } from '../../state/drafts'
import { addDate, deleteDate, formPatch, updateDate } from '../../state/actions'
import { peopleRows } from '../../reading/people'
import { nextKeep } from '../../engine/keep'
import { monthName, parseIsoDate } from '../../engine/dates'
import { formatOf } from '../../lib/format'
import { useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import type { KeepDate } from '../../types'
import { focusMissing } from '../../lib/focus'
import { draftAt, settleDraft } from '../../ask/cards'
import { enterSave, Mini } from './helpers'
import '../../styles/screens/plan.css'
export const lunarMonths = [
  'Tháng 1 (Giêng)',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12 (Chạp)',
]
export default function DateSheet({ id, values, close }: SheetProps) {
  const leapId = useId()
  const data = useApp(),
    now = useNow(),
    [opened] = useState(() => data.dates.find((d) => d.id === id)),
    // "Change" on a card of Ask: the sheet starts from what the card proposed, as long as the card is still open.
    [proposed] = useState(() => {
      const card = id ? null : draftAt(data, values.card)
      return card?.kind === 'date' ? card : null
    }),
    initial = {
      title: opened?.title ?? proposed?.title ?? '',
      calendar: opened?.calendar ?? proposed?.calendar ?? 'solar',
      month: opened?.month ?? proposed?.month ?? now.getMonth() + 1,
      day: opened ? String(opened.day) : proposed ? String(proposed.day) : '',
      leap: !!(opened?.leap ?? proposed?.leap),
      personId:
        opened?.personId ??
        (data.people.some((p) => p.id === proposed?.personId) ? proposed?.personId : undefined) ??
        (data.people.some((p) => p.id === values.with) ? values.with : ''),
    }
  const [draft, set, clear, left] = useDraft(`date:${proposed ? values.card : id ?? 'new'}`, initial),
    [tried, attempt] = useState(false),
    [picking, pick] = useState(false),
    [error, fail] = useState(''),
    box = useRef<HTMLDivElement>(null)
  const max =
      draft.calendar === 'lunar'
        ? 30
        : new Date(2000, draft.month, 0).getDate(),
    number = Number(draft.day),
    wrong = !/^\d{1,2}$/.test(draft.day) || number < 1 || number > max
  const dayError =
    draft.day && wrong
      ? draft.calendar === 'solar'
        ? `${monthName(draft.month - 1)} has at most ${max} days.`
        : 'A lunar month has at most 30 days.'
      : tried && wrong
        ? 'Enter the day.'
        : null
  const input = {
    title: draft.title,
    calendar: draft.calendar as KeepDate['calendar'],
    month: draft.month,
    day: number,
    leap: draft.calendar === 'lunar' ? draft.leap : undefined,
    personId: draft.personId || undefined,
  }
  const next = !wrong
      ? nextKeep({ ...input, id: id ?? '', createdAt: '' }, now)
      : null,
    gone = id && !data.dates.some((d) => d.id === id)
  const save = () => {
    attempt(true)
    if (!draft.title.trim() || wrong) {
      focusMissing(box.current)
      return
    }
    const result =
      id && opened
        ? updateDate(
            id,
            formPatch(
              {
                title: opened.title,
                calendar: opened.calendar,
                month: opened.month,
                day: opened.day,
                leap: opened.leap,
                personId: opened.personId,
              },
              input,
            ),
          )
        : addDate(input)
    if (result.ok) {
      if (proposed) settleDraft(values.card, result.value as string)
      clear()
      close()
    } else fail(result.message)
    tell(result, 'Date saved')
  }
  return (
    <Sheet
      title="A date to remember"
      onClose={close}
      foot={
        gone ? (
          <Button wide onClick={close}>
            Close
          </Button>
        ) : (
          <>
            <Button wide onClick={save}>
              Save
            </Button>
            {id && (
              <LinkButton
                icon="trash"
                onClick={() => {
                  const result = deleteDate(id)
                  if (result.ok) {
                    clear()
                    close()
                  }
                  tell(result, 'Date deleted')
                }}
              >
                Delete
              </LinkButton>
            )}
          </>
        )
      }
    >
      {gone ? (
        <p>This date is no longer here.</p>
      ) : (
        <div ref={box}>
          {left && <DraftNote onStartOver={clear} />}
          <Form onKeyDown={enterSave(save)}>
            <Field
              label="What is it?"
              error={
                tried && !draft.title.trim() ? 'Give this date a name.' : null
              }
            >
              <TextInput
                value={draft.title}
                onChange={(e) => set({ ...draft, title: e.target.value })}
              />
            </Field>
            <Group label="Which calendar?">
              <Segmented
                label="Calendar"
                value={draft.calendar}
                onChange={(v) =>
                  set({ ...draft, calendar: v as KeepDate['calendar'] })
                }
                options={[
                  { value: 'solar', label: 'Western' },
                  { value: 'lunar', label: 'Vietnamese lunar' },
                ]}
              />
            </Group>
            <div className="g-pair">
              <Field label="Day" error={dayError}>
                <TextInput
                  inputMode="numeric"
                  value={draft.day}
                  onChange={(e) => set({ ...draft, day: e.target.value })}
                />
              </Field>
              <Field
                label={draft.calendar === 'lunar' ? 'Lunar month' : 'Month'}
              >
                <Select
                  value={draft.month}
                  onChange={(e) =>
                    set({ ...draft, month: Number(e.target.value) })
                  }
                >
                  {Array.from({ length: 12 }, (_, m) => (
                    <option key={m} value={m + 1}>
                      {draft.calendar === 'lunar'
                        ? lunarMonths[m]
                        : monthName(m)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            {draft.calendar === 'lunar' && (
              <div className="g-plan-check">
                <Check
                  id={leapId}
                  label="It was a leap month (tháng nhuận)"
                  on={draft.leap}
                  onChange={(leap) => set({ ...draft, leap })}
                />
                <label htmlFor={leapId}>
                  It was a leap month (tháng nhuận)
                </label>
              </div>
            )}
          </Form>
          {next && (
            <Note
              lead={<Mini date={next} />}
              title={formatOf(data.settings).day(parseIsoDate(next), {
                weekday: true,
                year: true,
              })}
            >
              GURU works out the Western date again every year, and shows it on
              Today two weeks before.
            </Note>
          )}
          <div className="g-rows">
            {picking ? (
              <PickPeople
                label="Belongs to"
                people={peopleRows(data, now)}
                value={draft.personId ? [draft.personId] : []}
                onChange={(v) => set({ ...draft, personId: v[0] ?? '' })}
              />
            ) : (
              <OpenRow
                title="Belongs to"
                sub={
                  data.people.find((p) => p.id === draft.personId)?.name ??
                  'Nobody yet'
                }
                onClick={() => pick(true)}
              />
            )}
          </div>
          {error && <p className="g-error">{error}</p>}
        </div>
      )}
    </Sheet>
  )
}
