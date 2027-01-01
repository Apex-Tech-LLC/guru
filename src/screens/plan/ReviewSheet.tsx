import { useRef, useState } from 'react'
import {
  Button,
  DraftNote,
  Field,
  Form,
  Icon,
  Sheet,
  TextArea,
  TextInput,
} from '../../parts'
import { getData, useApp } from '../../state/store'
import { formPatch, saveReview, updateReview } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { reviewState } from '../../reading/recap'
import { useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { focusMissing } from '../../lib/focus'
import { enterSave } from './helpers'
import '../../styles/screens/plan.css'
export default function ReviewSheet({ id, close }: SheetProps) {
  const data = useApp(),
    now = useNow(),
    state = reviewState(data, now)
  const [opened] = useState(() =>
    id
      ? data.reviews.find((r) => r.id === id)
      : data.reviews.find(
          (r) =>
            r.kind === 'weekly' &&
            reviewState({ ...data, reviews: [] }, new Date(r.at)).from ===
              state.from,
        ),
  )
  const [initial] = useState(() => ({
    went_well: opened?.went_well ?? '',
    got_in_way: opened?.got_in_way ?? '',
    next_focus: opened?.next_focus ?? '',
  }))
  const [draft, set, clear, left] = useDraft(
      `review:${opened?.id ?? state.from}`,
      initial,
    ),
    [empty, flag] = useState(false),
    box = useRef<HTMLDivElement>(null),
    gone =
      (id && !opened) ||
      (opened && !data.reviews.some((r) => r.id === opened.id))
  const save = () => {
    if (
      ![draft.went_well, draft.got_in_way, draft.next_focus].some((v) =>
        v.trim(),
      )
    ) {
      flag(true)
      focusMissing(box.current)
      return
    }
    const result = opened
      ? updateReview(opened.id, formPatch(initial, draft), true)
      : saveReview({ ...draft, kind: 'weekly' }, true)
    if (!result.ok) {
      tell(result, '')
      return
    }
    const saved = getData().reviews.find(
      (r) => r.id === (opened?.id ?? result.value),
    )
    clear()
    close()
    tell(
      result,
      draft.next_focus.trim() && !saved?.goalId
        ? 'Saved. Your three goals stay as they are.'
        : 'Week saved',
    )
  }
  const icons = { meetings: 'talk', goal: 'goal', days: 'sun' } as const
  return (
    <Sheet
      title="How was your week?"
      onClose={close}
      foot={
        <Button wide onClick={gone ? close : save}>
          {gone ? 'Close' : 'Save'}
        </Button>
      }
    >
      {gone ? (
        <p>This review is no longer here.</p>
      ) : (
        <div ref={box}>
          {left && <DraftNote onStartOver={clear} />}
          {!!state.facts.length && (
            <ul className="g-facts3">
              {state.facts.map((f) => (
                <li className="g-fact" key={f.id}>
                  <Icon name={icons[f.id]} small />
                  {f.text}
                </li>
              ))}
            </ul>
          )}
          <Form onKeyDown={enterSave(save)}>
            <Field
              label="What went well?"
              error={
                empty && !Object.values(draft).some((v) => v.trim())
                  ? 'Write at least one answer.'
                  : null
              }
            >
              <TextArea
                className="is-two"
                rows={2}
                value={draft.went_well}
                onChange={(e) => set({ ...draft, went_well: e.target.value })}
              />
            </Field>
            <Field label="What got in the way?">
              <TextArea
                className="is-two"
                rows={2}
                value={draft.got_in_way}
                onChange={(e) => set({ ...draft, got_in_way: e.target.value })}
              />
            </Field>
            <Field label="One thing for next week">
              <TextInput
                placeholder="It becomes a goal"
                value={draft.next_focus}
                onChange={(e) => set({ ...draft, next_focus: e.target.value })}
              />
            </Field>
          </Form>
          {state.last && !opened && (
            <p className="g-sub g-foot">
              {state.last.when} you wrote: “{state.last.text}”
            </p>
          )}
        </div>
      )}
    </Sheet>
  )
}
