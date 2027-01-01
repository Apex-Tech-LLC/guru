import { useRef, useState } from 'react'
import { Button, Fold } from '../parts'

/** The report that can be copied and sent. A function makes the text when the fold is opened, so it says how things stand then. */
export default function Report({ title, text }: { title: string; text: string | (() => string) }) {
  const node = useRef<HTMLPreElement>(null), [select, setSelect] = useState(false), [copied, setCopied] = useState(false)
  const [made, setMade] = useState(() => typeof text === 'string' ? text : ''), shown = typeof text === 'string' ? text : made
  const copy = async () => {
    setCopied(false); setSelect(false)
    try { await navigator.clipboard.writeText(shown); setCopied(true) }
    catch {
      setSelect(true)
      const range = document.createRange(); range.selectNodeContents(node.current!)
      const selection = window.getSelection(); selection?.removeAllRanges(); selection?.addRange(range)
    }
  }
  return <div onClick={event => { if (typeof text !== 'string' && (event.target as Element).closest('summary')) setMade(text()) }}>
    <Fold title={title}><p className="g-sub">Copy this and send it to the person who invited you. It contains no names and no birthdays.</p><pre ref={node} className="g-sub g-code g-report" tabIndex={0}>{shown}</pre><Button kind="quiet" size="s" icon="copy" onClick={() => { void copy() }}>{copied ? 'Copied.' : 'Copy'}</Button>{select && <p className="g-sub">Copy it from here.</p>}</Fold>
  </div>
}
