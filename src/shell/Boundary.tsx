import { Component, type ReactNode } from 'react'
import { Button, Sheet } from '../parts'
import { goTo } from '../router'
import { saveBackup } from '../lib/backup'
import { closeSheet } from '../lib/sheet'
import { SHEET_NAMES, type SheetName } from './sheets'

export function ReloadNote() {
  return <section className="g-view g-recovery"><h1 className="g-title">Reload to continue</h1><p>A file changed while GURU was open.</p><Button onClick={() => location.reload()}>Reload</Button></section>
}
export default class Boundary extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    const needsReload = document.documentElement.hasAttribute('data-reload-needed')
    const actions = <div className="g-btns"><Button onClick={() => location.reload()}>Reload</Button>
      <Button kind="quiet" onClick={() => goTo({ name: 'today', date: null })}>Go to Today</Button>
      <Button kind="quiet" onClick={() => { void saveBackup() }}>Save a backup</Button>
      <Button kind="quiet" onClick={() => { void navigator.clipboard?.writeText(`GURU ${__BUILD_ID__}; page: ${this.props.name}; render failed`) }}>Copy report</Button></div>
    if (SHEET_NAMES.includes(this.props.name as SheetName)) return <Sheet title={needsReload ? 'Reload to continue' : 'This page could not open.'} onClose={closeSheet} foot={actions}><p>Your saved data is still here.</p></Sheet>
    if (needsReload) return <ReloadNote />
    return <section className="g-view g-recovery"><h1 className="g-title">This page could not open.</h1><p>Your saved data is still here.</p>{actions}</section>
  }
}
