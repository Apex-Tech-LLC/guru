import { useEffect } from 'react'
import { Button, Sheet, Steps } from '../parts'
import { saveBackupAndSay } from '../lib/backup'
import { deviceWord, insideApp } from '../lib/device'
import { leaveCode } from '../lib/handover'
import type { SheetProps } from '../lib/sheet'
import { promptInstall, useInstall, useInstalledNow } from '../pwa/install'
import { useBeta } from '../state/store'
import AppAddress from './AppAddress'
import InviteCode from './InviteCode'
import { installSteps } from './installSteps'

export default function InstallSheet({ close }: SheetProps) {
  const state = useInstall(), fresh = useInstalledNow(), code = useBeta().code
  const plan = installSteps({ userAgent: navigator.userAgent, platform: navigator.platform, touch: navigator.maxTouchPoints, install: state, device: deviceWord(), fresh, code, inside: insideApp() })
  // A new place of its own starts empty: the code goes along, for the one time it is added
  useEffect(() => { if (plan.home && code) leaveCode(code) }, [plan.home, code])
  const foot = plan.foot === 'backup' ? <Button wide icon="save" onClick={() => { void saveBackupAndSay() }}>Save a backup</Button>
    : plan.foot === 'install' ? <Button wide onClick={() => { void promptInstall() }}>Install</Button>
    : <Button wide onClick={close}>Close</Button>
  return <Sheet title={plan.title} onClose={close} foot={foot}>
    <p>{plan.text}</p>
    {plan.steps.length > 0 && <Steps items={plan.steps} />}
    {plan.code && ('value' in plan.code ? <InviteCode code={plan.code.value} /> : 'open' in plan.code ? <AppAddress there={plan.code.open} code={code ?? null} /> : <p className="g-sub">{plan.code.text}</p>)}
  </Sheet>
}
