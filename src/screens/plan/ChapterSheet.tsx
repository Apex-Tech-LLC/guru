import { useRef, useState } from 'react'
import { Button, DraftNote, Field, Form, Sheet, TextArea } from '../../parts'
import { CHAPTERS } from '../../content/milestones'
import { ageOn } from '../../engine/dates'
import { useApp } from '../../state/store'
import { answerChapter } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import '../../styles/screens/plan.css'
export default function ChapterSheet({ id, close }: SheetProps) {
  const data = useApp(),
    now = useNow(),
    age =
      id !== null && /^(?:0|7|14|21|28|35|42|49|56|63|70|77|84)$/.test(id)
        ? Number(id)
        : id
          ? null
          : data.profile.birth?.date
            ? Math.max(
                0,
                Math.min(
                  84,
                  Math.floor(ageOn(data.profile.birth.date, now) / 7) * 7,
                ),
              )
            : null
  const [initial] = useState(() => ({
      text: age !== null ? (data.profile.chapters?.[String(age)] ?? '') : '',
    })),
    [draft, set, clear, left] = useDraft(`chapter:${age ?? 'none'}`, initial),
    box = useRef<HTMLDivElement>(null)
  const save = () => {
    if (age === null) return
    const result = answerChapter(age, draft.text)
    if (result.ok) {
      clear()
      close()
    }
    tell(result, 'Answer saved')
  }
  return (
    <Sheet
      title="Your answer"
      onClose={close}
      foot={
        <Button wide onClick={age === null ? close : save}>
          {age === null ? 'Close' : 'Save'}
        </Button>
      }
    >
      {age === null ? (
        <p>
          {id
            ? 'This chapter is no longer here.'
            : 'Add your birthday to find your current chapter.'}
        </p>
      ) : (
        <div ref={box}>
          {left && <DraftNote onStartOver={clear} />}
          <Form>
            <Field label={CHAPTERS[age / 7].question}>
              <TextArea
                voice
                value={draft.text}
                onChange={(e) => set({ text: e.target.value })}
              />
            </Field>
          </Form>
        </div>
      )}
    </Sheet>
  )
}
