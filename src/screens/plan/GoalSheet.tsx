import { useRef, useState } from 'react'
import {
  Button,
  Chips,
  DayToggles,
  DraftNote,
  Field,
  Form,
  Group,
  LinkButton,
  Segmented,
  Sheet,
  TextInput,
} from '../../parts'
import { useApp } from '../../state/store'
import { useDraft } from '../../state/drafts'
import {
  addGoal,
  archiveGoal,
  formPatch,
  restoreGoal,
  updateGoal,
} from '../../state/actions'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import type { Horizon } from '../../types'
import { focusMissing } from '../../lib/focus'
import { draftAt, settleDraft } from '../../ask/cards'
import { enterSave } from './helpers'
import '../../styles/screens/plan.css'
const spans = ['week', 'month', 'year', 'life'] as const
export default function GoalSheet({ id, values, close }: SheetProps) {
  const data = useApp(),
    [opened] = useState(() => data.goals.find((g) => g.id === id)),
    // "Change" on a card of Ask: the sheet starts from what the card proposed, as long as the card is still open.
    [proposed] = useState(() => {
      const card = id ? null : draftAt(data, values.card)
      return card?.kind === 'goal' ? card : null
    }),
    initial = {
      title: opened?.title ?? proposed?.title ?? '',
      horizon:
        opened?.horizon ??
        proposed?.horizon ??
        (spans.includes(values.for as Horizon)
          ? (values.for as Horizon)
          : 'week'),
      habit: !!(opened?.perWeek ?? proposed?.perWeek),
      perWeek: opened?.perWeek ?? proposed?.perWeek ?? 3,
    }
  const [draft, set, clear, left] = useDraft(`goal:${proposed ? values.card : id ?? 'new'}`, initial),
    [missing, mark] = useState(false),
    [error, fail] = useState(''),
    box = useRef<HTMLDivElement>(null)
  const gone = id && !data.goals.some((g) => g.id === id)
  const save = () => {
    if (!draft.title.trim()) {
      mark(true)
      focusMissing(box.current)
      return
    }
    const edited = {
      title: draft.title,
      horizon: draft.horizon,
      perWeek: draft.habit ? draft.perWeek : undefined,
    }
    const result =
      id && opened
        ? updateGoal(
            id,
            formPatch(
              {
                title: opened.title,
                horizon: opened.horizon,
                perWeek: opened.perWeek,
              },
              edited,
            ),
          )
        : addGoal(draft.horizon, draft.title, undefined, edited.perWeek)
    if (!result.ok) {
      fail(result.message)
      tell(result, '')
      return
    }
    if (proposed && result.value) settleDraft(values.card, result.value as string)
    clear()
    close()
    tell(result, id ? 'Goal saved' : 'Goal added')
  }
  return (
    <Sheet
      title={id ? 'Your goal' : 'New goal'}
      onClose={close}
      foot={
        gone ? (
          <Button wide onClick={close}>
            Close
          </Button>
        ) : (
          <>
            <Button wide onClick={save}>
              {id ? 'Save' : 'Add goal'}
            </Button>
            {id && (
              <LinkButton
                onClick={() => {
                  const result =
                    opened?.status === 'archived'
                      ? restoreGoal(id)
                      : archiveGoal(id)
                  if (result.ok) {
                    clear()
                    close()
                  }
                  tell(
                    result,
                    opened?.status === 'archived'
                      ? 'Goal brought back'
                      : 'Goal archived',
                  )
                }}
              >
                {opened?.status === 'archived' ? 'Bring it back' : 'Archive'}
              </LinkButton>
            )}
          </>
        )
      }
    >
      {gone ? (
        <p>This goal is no longer here.</p>
      ) : (
        <div ref={box}>
          {left && <DraftNote onStartOver={clear} />}
          <Form onKeyDown={enterSave(save)}>
            <Field
              label="What do you want?"
              error={
                missing && !draft.title.trim()
                  ? 'Write what you want to do.'
                  : null
              }
            >
              <TextInput
                value={draft.title}
                placeholder="One thing, in your words"
                onChange={(e) => set({ ...draft, title: e.target.value })}
              />
            </Field>
            <Group label="By when?" hint={error || undefined}>
              <Chips
                label="Goal span"
                value={draft.horizon}
                onChange={(v) => {
                  set({ ...draft, horizon: v[0] as Horizon })
                  fail('')
                }}
                options={spans.map((value, i) => ({
                  value,
                  label: [
                    'This week',
                    'This month',
                    'This year',
                    'This chapter',
                  ][i],
                }))}
              />
            </Group>
            <Group label="What kind?">
              <Segmented
                label="Goal kind"
                value={draft.habit ? 'habit' : 'once'}
                onChange={(v) => set({ ...draft, habit: v === 'habit' })}
                options={[
                  { value: 'once', label: 'One thing to finish' },
                  { value: 'habit', label: 'A habit' },
                ]}
              />
            </Group>
            {draft.habit && (
              <Group
                label="How many times a week?"
                hint="Miss one and nothing breaks. GURU only counts the week."
              >
                <DayToggles
                  label="Times a week"
                  value={[String(draft.perWeek)]}
                  single
                  onChange={(v) => set({ ...draft, perWeek: Number(v[0]) })}
                  items={Array.from({ length: 7 }, (_, i) => ({
                    value: String(i + 1),
                    short: String(i + 1),
                    full: `${i + 1} times a week`,
                  }))}
                />
              </Group>
            )}
          </Form>
        </div>
      )}
    </Sheet>
  )
}
