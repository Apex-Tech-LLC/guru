import { Component, useRef, useState, type ReactNode } from 'react'
import { Button, Fold, Sheet, ToastHost } from '../parts'
import { goTo } from '../router'
import { saveBackupAndSay } from '../lib/backup'
import { deviceWord } from '../lib/device'
import { closeSheet } from '../lib/sheet'
import { rememberError, reportText } from '../lib/report'
import { getBeta, getStorage, setBeta } from '../state/store'
import { SHEET_NAMES, type SheetName } from './sheets'
import { PartLoadError } from './lazy'
import Halt from './Halt'

function Report({ text }: { text: string }) {
  const node = useRef<HTMLPreElement>(null), [select, setSelect] = useState(false), [copied, setCopied] = useState(false)
  const copy = async () => {
    setCopied(false); setSelect(false)
    try { await navigator.clipboard.writeText(text); setCopied(true) }
    catch {
      setSelect(true)
      const range = document.createRange(); range.selectNodeContents(node.current!)
      const selection = window.getSelection(); selection?.removeAllRanges(); selection?.addRange(range)
    }
  }
  return <Fold title="Tell us what happened"><p className="g-sub">Copy this and send it to the person who invited you. It contains no names and no birthdays.</p><pre ref={node} className="g-sub g-code g-report" tabIndex={0}>{text}</pre><Button kind="quiet" size="s" icon="copy" onClick={() => { void copy() }}>{copied ? 'Copied.' : 'Copy'}</Button>{select && <p className="g-sub">Copy it from here.</p>}</Fold>
}
function Crash({name, at, error, again, whole}: {name:string; at:string; error:unknown; again:boolean; whole:boolean}) {
  const loading = error instanceof PartLoadError, sheet = !whole && SHEET_NAMES.includes(name as SheetName)
  let accepted = false, saving = false
  try { accepted = !!getBeta().unlocked; saving = getStorage().write === 'ok' } catch { /* The outer boundary cannot rely on app state. */ }
  const title = loading ? 'Reload to continue' : sheet ? 'Something broke here.' : 'Something broke on this screen.'
  const message = loading ? 'A part of GURU did not load. What you saved is still here.'
    : again ? sheet ? 'It broke again. Save a backup. The rest of GURU still works.' : 'It broke again. Save a backup, then try the other pages.'
    : saving ? `Your data is safe on this ${deviceWord()}. Reloading usually helps.` : 'Reloading usually helps. Save a backup first.'
  const needsBackup = !loading && (sheet || accepted) && (!saving || again)
  const reload = <Button kind={needsBackup ? 'quiet' : 'ink'} size={sheet || needsBackup ? 'm' : 'l'} icon="redo" wide={!sheet && !needsBackup} onClick={() => location.reload()}>Reload</Button>
  const backup = <Button kind={needsBackup ? 'ink' : 'quiet'} size={!sheet && needsBackup ? 'l' : 'm'} wide={!sheet && needsBackup} onClick={() => { void saveBackupAndSay() }}>Save a backup</Button>
  const go = () => {
    if (name === 'welcome' || whole) setBeta({...getBeta(),onboarded:true})
    goTo(name === 'today' ? {name:'me'} : {name:'today',date:null})
    if (whole) location.reload()
  }
  const close = <Button kind="quiet" onClick={closeSheet}>Close</Button>
  const foot = sheet ? <div className="g-btns is-fill">{needsBackup ? <>{backup}{again ? close : reload}</> : <>{reload}{close}</>}</div>
    : loading || !accepted ? reload : <>
      {needsBackup ? backup : reload}<div className="g-btns is-fill g-halt-b"><Button kind="quiet" onClick={go}>{name === 'today' ? 'Go to Me' : 'Go to Today'}</Button>{needsBackup ? reload : backup}</div>
    </>
  const report = <Report text={reportText(['app','gate','gatehome'].includes(name) ? name : at || name,error)} />
  if (sheet) return <Sheet title={title} onClose={closeSheet} foot={foot}><p className="g-voice is-s">{message}</p>{report}</Sheet>
  const body = <><p className="g-voice is-s">{message}</p>{report}</>
  const page = <Halt title={title} inside={!whole && name !== 'welcome' && name !== 'gate' && name !== 'gatehome'} foot={foot}>{body}</Halt>
  return name === 'app' ? <div className="g-app">{page}<ToastHost /></div> : page
}
type Props = { name: string; at: string; children: ReactNode; whole?: boolean }
type State = { error: unknown; failed: boolean; at: string; again: boolean }
export default class Boundary extends Component<Props, State> {
  state: State = { error: null, failed: false, at: this.props.at, again:false }
  static getDerivedStateFromError(error: unknown) { return { error, failed:true } }
  static getDerivedStateFromProps(props: Props, state: State) { return props.at !== state.at ? {error:null,failed:false,at:props.at,again:false} : null }
  componentDidCatch(error: unknown) {
    rememberError(error)
    try {
      const key = 'guru.broke.' + this.props.name, again = sessionStorage.getItem(key) === '1'
      sessionStorage.setItem(key, '1'); this.setState({again})
    } catch { /* A blocked session cannot prevent the recovery page. */ }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return <Crash name={this.props.name} at={this.props.at} error={this.state.error} again={this.state.again} whole={!!this.props.whole} />
  }
}
