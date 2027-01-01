import { useRef, useState } from 'react'
import { Button } from '../parts'

/** The invite code with "Copy": GURU on the home screen starts empty and asks for it once. */
export default function InviteCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false), shown = useRef<HTMLElement>(null)
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true) }
    catch {
      const range = document.createRange(), selection = getSelection()
      if (shown.current && selection) { range.selectNodeContents(shown.current); selection.removeAllRanges(); selection.addRange(range) }
    }
  }
  return <div className="g-note"><p>Your invite code<b ref={shown}>{code}</b></p><Button size="s" icon="copy" onClick={() => { void copy() }}>{copied ? 'Copied.' : 'Copy'}</Button></div>
}
