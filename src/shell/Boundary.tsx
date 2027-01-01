import { Component, type ReactNode } from 'react'
import { Button, Sheet } from '../parts'
import { goTo } from '../router'
import { saveBackup } from '../lib/backup'
import { closeSheet } from '../lib/sheet'
import { SHEET_NAMES, type SheetName } from './sheets'
import { PartLoadError } from './lazy'

const loadMessage = 'A part of GURU did not load. What you saved is still here.'
type Props = { name: string; at: string; children: ReactNode }
type State = { error: unknown; failed: boolean; at: string }
export default class Boundary extends Component<Props, State> {
  state: State = { error: null, failed: false, at: this.props.at }
  static getDerivedStateFromError(error: unknown) { return { error, failed: true } }
  static getDerivedStateFromProps(props: Props, state: State) {
    return props.at !== state.at ? { error: null, failed: false, at: props.at } : null
  }
  render() {
    if (!this.state.failed) return this.props.children
    const loading = this.state.error instanceof PartLoadError
    const title = loading ? 'Reload to continue' : 'This page could not open.'
    const message = loading ? loadMessage : 'Your saved data is still here.'
    const actions = loading ? <Button onClick={() => location.reload()}>Reload</Button> : <div className="g-btns">
      <Button onClick={() => location.reload()}>Reload</Button>
      <Button kind="quiet" onClick={() => goTo({ name: 'today', date: null })}>Go to Today</Button>
      <Button kind="quiet" onClick={() => { void saveBackup() }}>Save a backup</Button>
      <Button kind="quiet" onClick={() => { void navigator.clipboard?.writeText(`GURU ${__BUILD_ID__}; page: ${this.props.name}; render failed`) }}>Copy report</Button>
    </div>
    if (SHEET_NAMES.includes(this.props.name as SheetName)) return <Sheet title={title} onClose={closeSheet} foot={actions}><p>{message}</p></Sheet>
    return <section className="g-view g-recovery"><h1 className="g-title">{title}</h1><p>{message}</p>{actions}</section>
  }
}
