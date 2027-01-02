import { useEffect, useLayoutEffect, useRef, type FormEvent, type KeyboardEvent } from 'react'
import { Icon } from '../../parts'
import { send } from '../../ask/chat'
import { useDraft } from '../../state/drafts'

export const MAX_LINE = 1000
const FIVE = 5

/** The line to write on. It grows up to five lines; Enter asks, Shift+Enter starts another line. What was typed stays when the page is left. */
export default function Composer({ placeholder }: { placeholder: string }) {
  // Older drafts of the line hold `{ text }` too.
  const [draft, set, clear] = useDraft<{ text: string }>('chat', { text: '' })
  const text = typeof draft.text === 'string' ? draft.text : ''
  const box = useRef<HTMLTextAreaElement>(null), form = useRef<HTMLFormElement>(null)

  // The height of the line is data: as many lines as the words need, up to five. An empty line needs room for its hint, which wraps when the letters are big.
  useLayoutEffect(() => {
    const area = box.current
    if (!area) return
    const fit = () => {
      area.style.height = 'auto'
      const empty = area.value === ''
      if (empty) area.value = area.placeholder
      const look = getComputedStyle(area), line = parseFloat(look.lineHeight) || 24, padding = parseFloat(look.paddingTop) + parseFloat(look.paddingBottom)
      area.style.height = `${Math.min(area.scrollHeight, line * FIVE + padding)}px`
      if (empty) area.value = ''
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [text])

  // The page and a toast keep above the line, however tall it is.
  useEffect(() => {
    const node = form.current
    if (!node) return
    const root = document.documentElement, measure = () => root.style.setProperty('--compose', `${node.offsetHeight}px`)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(node)
    return () => { watch.disconnect(); root.style.removeProperty('--compose') }
  }, [])

  const ask = () => {
    if (!send(text)) return
    clear()
    // A finger wants the page back; a mouse stays where it is.
    if (matchMedia('(pointer: coarse)').matches) box.current?.blur()
  }
  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    ask()
  }
  const submit = (event: FormEvent) => { event.preventDefault(); ask() }

  return <form ref={form} className="g-compose" onSubmit={submit}>
    <div className="g-compose-in">
      <textarea ref={box} rows={1} value={text} maxLength={MAX_LINE} enterKeyHint="send" placeholder={placeholder} aria-label="Ask GURU"
        autoComplete="off" onChange={event => set({ text: event.target.value })} onKeyDown={onKey} />
      <button type="submit" className="g-compose-b" aria-label="Send"><Icon name="send" /></button>
    </div>
  </form>
}
