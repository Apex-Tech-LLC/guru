import { Component, type ReactNode } from 'react'
import { Button } from '../parts'
import { goTo } from '../router'
import { saveBackup } from '../lib/backup'

export function ReloadNote() {
  return <section className="g-view g-recovery"><h1 className="g-title">Reload to continue</h1><p>A file changed while GURU was open.</p><Button onClick={() => location.reload()}>Reload</Button></section>
}
export default class Boundary extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    if (document.documentElement.hasAttribute('data-reload-needed')) return <ReloadNote />
    return <section className="g-view g-recovery"><h1 className="g-title">This page could not open.</h1><p>Your saved data is still here.</p>
      <div className="g-btns"><Button onClick={() => location.reload()}>Reload</Button>
      <Button kind="quiet" onClick={() => goTo({ name: 'today', date: null })}>Go to Today</Button>
      <Button kind="quiet" onClick={() => { void saveBackup() }}>Save a backup</Button>
      <Button kind="quiet" onClick={() => { void navigator.clipboard?.writeText(`GURU ${__BUILD_ID__}; page: ${this.props.name}; render failed`) }}>Copy report</Button></div>
    </section>
  }
}
