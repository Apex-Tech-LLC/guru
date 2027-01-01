import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, Rows, Sheet, SwitchRow, toast } from '../../parts'
import type { SheetProps } from '../../lib/sheet'
import { useApp } from '../../state/store'
import { useNow } from '../../lib/now'
import { dayReading } from '../../reading/day'
import { isoDate } from '../../engine/dates'
import { dayOffset } from '../../parts/Leaf'
import { isIos } from '../../lib/device'
import { saveFile } from '../../lib/file'
import { dateFromId } from './DayLeaf'
import { pictureWords, renderPicture } from './picture'
import '../../styles/screens/today.css'

export default function ShareSheet({ id, close }: SheetProps) {
  const data = useApp(), now = useNow(), [date] = useState(() => dateFromId(id, isoDate(now))), key = isoDate(date)
  const reading = useMemo(() => dayReading(data, date, now), [data, key])
  const [hours, setHours] = useState(true), [file, setFile] = useState<File | null>(null), [error, setError] = useState('')
  const [canShare, setCanShare] = useState(false), canvas = useRef<HTMLCanvasElement>(null), previous = useRef<HTMLSpanElement>(null)
  const [theme, setTheme] = useState(document.documentElement.dataset.theme)
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(document.documentElement.dataset.theme))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => observer.disconnect()
  }, [])
  useEffect(() => {
    let live = true; setFile(null); setError('')
    const surface = document.createElement('canvas'), colors = getComputedStyle(canvas.current!), old = getComputedStyle(previous.current!)
    void renderPicture(surface, reading, { hours, ink: colors.getPropertyValue('--ink').trim(), deep: colors.getPropertyValue('--ink-deep').trim(), previous: old.getPropertyValue('--ink').trim(), clock: data.settings.clock }).then(blob => {
      if (!live) return
      const shown = canvas.current!, ctx = shown.getContext('2d')!
      shown.width = surface.width; shown.height = surface.height; ctx.drawImage(surface, 0, 0)
      const ready = new File([blob], `guru-${key}.png`, { type: 'image/png' }); setFile(ready)
      try { setCanShare(!!navigator.share && !!navigator.canShare?.({ files: [ready] })) } catch { setCanShare(false) }
    }).catch(() => { if (live) setError('The picture could not be drawn. Close this sheet and try again.') })
    return () => { live = false }
  }, [reading, hours, theme, data.settings.clock])
  const share = () => {
    if (!file) { toast(error || 'The picture is being prepared. Try again in a moment.'); return }
    if (!canShare || !navigator.share) { toast('This browser cannot share pictures. Open GURU in Safari.'); return }
    // There is no await before this handoff: browsers require the original tap.
    void navigator.share({ files: [file] }).catch(e => { if (e?.name !== 'AbortError') toast('The picture could not be shared. Try again.') })
  }
  const save = () => {
    if (!file) { toast(error || 'The picture is being prepared. Try again in a moment.'); return }
    void saveFile(file.name, file, file.type, { share: false }).then(result => { if (result === 'downloaded') toast('The picture is in your downloads.'); else if (result === 'failed') toast('The picture could not be saved. Try again.') })
  }
  return <Sheet title="Share this day" onClose={close} foot={<div className="g-btns is-fill">
    {file ? <>
      {(canShare || isIos()) && <Button icon="share" onClick={share}>Share</Button>}
      {!isIos() && <Button kind={canShare ? 'quiet' : 'ink'} icon="save" onClick={save}>Save</Button>}
    </> : error ? <Button onClick={close}>Close</Button> : <p className="g-sub g-picture-wait" role="status">The picture is being prepared.</p>}
  </div>}>
    <div className="g-pic-in"><canvas className="g-day-picture" ref={canvas} data-day={reading.key} role="img" aria-label={pictureWords(reading, hours)} width="1080" height="1350" /><span ref={previous} data-day={dayOffset(key, -1)} hidden /></div>
    <Rows><SwitchRow title="Show my good hours" on={hours} onChange={setHours} /></Rows>
    <p className="g-sub">No names, no plans and no birthday are in the picture.</p>
    {error && <p className="g-error" role="alert">{error}</p>}
  </Sheet>
}
