import { useState } from 'react'
import { Button, DraftNote, Form, PlaceField, Sheet } from '../../parts'
import type { Place } from '../../types'
import { deviceWord } from '../../lib/device'
import { focusMissing } from '../../lib/focus'
import { useNow } from '../../lib/now'
import { tell } from '../../lib/tell'
import type { SheetProps } from '../../lib/sheet'
import { formPatch, updateProfile } from '../../state/actions'
import { useDraft } from '../../state/drafts'
import { useApp } from '../../state/store'
import { Problem, inDialog, saveOnEnter } from './common'
import { clockNote } from './say'

/** The city GURU counts the hours for. The birth city is never offered here by itself. */
export default function WhereSheet({ close }: SheetProps) {
  const data = useApp(), now = useNow()
  const [opened] = useState(() => ({ currentPlace: data.profile.currentPlace })), [initial] = useState(() => ({ place: data.profile.currentPlace ?? null }))
  const [form, set, clear, left] = useDraft<{ place: Place | null }>('me-where', initial), [missing, setMissing] = useState(false)
  const place = form.place, note = place ? clockNote(place, data.profile, now, deviceWord()) : null
  const save = () => {
    if (!place) { setMissing(true); focusMissing(inDialog(), '.g-find input'); return }
    const result = updateProfile(formPatch(opened, { currentPlace: place }))
    if (!result.ok) { tell(result, ''); return }
    clear(); close(); tell(result, 'Your city is saved.')
  }
  return <Sheet title="Where are you now?" onClose={close} foot={<Button wide onClick={save}>Save</Button>}>
    {left && <DraftNote onStartOver={() => { clear(); setMissing(false) }} />}
    {note && <p className="g-voice is-s">{note}</p>}
    <Form onKeyDown={saveOnEnter(save)}>
      <PlaceField label="City" value={place} zone={Intl.DateTimeFormat().resolvedOptions().timeZone} onChange={next => { set({ place: next }); if (next) setMissing(false) }} />
      {missing && !place && <Problem>Choose a city from the list.</Problem>}
    </Form>
  </Sheet>
}
