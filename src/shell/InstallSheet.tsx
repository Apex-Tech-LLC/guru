import { Button, Sheet, Steps } from '../parts'
import { saveBackupAndSay } from '../lib/backup'
import { deviceWord } from '../lib/device'
import type { SheetProps } from '../lib/sheet'
import { promptInstall, useInstall, useInstalledNow } from '../pwa/install'
import { useBeta } from '../state/store'
import InviteCode from './InviteCode'
import { installSteps } from './installSteps'

export default function InstallSheet({ close }: SheetProps) {
  const state = useInstall(), fresh = useInstalledNow(), code = useBeta().code
  const plan = installSteps({ userAgent: navigator.userAgent, platform: navigator.platform, touch: navigator.maxTouchPoints, install: state, device: deviceWord(), fresh, code })
  const foot = plan.foot === 'backup' ? <Button wide icon="save" onClick={() => { void saveBackupAndSay() }}>Save a backup</Button>
    : plan.foot === 'install' ? <Button wide onClick={() => { void promptInstall() }}>Install</Button>
    : <Button wide onClick={close}>Close</Button>
  return <Sheet title={plan.title} onClose={close} foot={foot}>
    <p>{plan.text}</p>
    {plan.steps.length > 0 && <Steps items={plan.steps} />}
    {plan.code && ('value' in plan.code ? <InviteCode code={plan.code.value} /> : <p className="g-sub">{plan.code.text}</p>)}
  </Sheet>
}
