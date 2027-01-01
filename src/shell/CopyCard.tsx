import { useRef, useState } from 'react'
import { Button } from '../parts'

/** Puts the text on the clipboard. Where the clipboard refuses, through a hidden field; true only when something was copied. */
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch { /* Try the older way. */ }
  const field = document.createElement('textarea')
  field.value = text; field.setAttribute('readonly', ''); field.className = 'g-hide'
  document.body.append(field); field.select()
  try { return document.execCommand('copy') } catch { return false } finally { field.remove() }
}

/** A line and the text to copy with "Copy": the invite code, or the address of GURU. */
export default function CopyCard({ lead, shown, copy }: { lead: string; shown: string; copy: string }) {
  const [copied, setCopied] = useState(false), text = useRef<HTMLElement>(null)
  const press = async () => {
    if (await copyText(copy)) { setCopied(true); return }
    const selection = getSelection(), range = document.createRange()
    if (text.current && selection) { range.selectNodeContents(text.current); selection.removeAllRanges(); selection.addRange(range) }
  }
  return <div className="g-note"><p>{lead}<b ref={text}>{shown}</b></p><Button size="s" icon="copy" onClick={() => { void press() }}>{copied ? 'Copied.' : 'Copy'}</Button></div>
}
