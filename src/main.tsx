import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { inviteFromUrl, stripInvite } from './engine/betaGate'
import { onlyInsideApp, isStandalone } from './lib/device'
import { takeCode } from './lib/handover'
import { getBeta } from './state/store'
import { openSheet, closeSheet, readSheet } from './lib/sheet'
import { setTheme } from './lib/theme'
import { addTo } from './lib/addTo'
import { readNow } from './lib/now'
import { growLeaf } from './lib/transition'
import { toast } from './parts'
import { sheets, warmSheets } from './shell/sheets'
import { startKeyboard } from './lib/keyboard'
import { startSecondTap } from './lib/secondTap'
import Boundary from './shell/Boundary'
import { startReports } from './lib/report'
import { App } from './App'
import { parseHash, writeAddress, goTo, readRoute, hrefOf, readMovement } from './router'
import { screens, warmScreens } from './shell/screens'
import { startUpdates } from './pwa/updates'
import { startMornings } from './pwa/mornings'
import { startInstall } from './pwa/install'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/ui.css'
import './styles/leaf.css'
import './styles/shell.css'

const invite = inviteFromUrl(location.search, location.hash)
// Inside another app the invite stays in the address until "Go on here": "Open in browser" in that app's menu opens the address as it stands
if (invite && !(onlyInsideApp() && !getBeta().unlocked)) history.replaceState(history.state, '', stripInvite(location.href))
// GURU put on the home screen starts empty; the browser it came from left the code in a cookie
const handed = !invite && isStandalone() && !getBeta().unlocked ? takeCode() : null
writeAddress(location.hash, { replace: true, sheet: !!history.state?.guruSheet })
void screens[parseHash(location.hash).name].preload().catch(() => {})
if (import.meta.env.MODE === 'browser') Object.assign(window, { __guruShell: { goTo, readRoute, hrefOf, parseHash, openSheet, closeSheet, readSheet, setTheme, readNow, addTo, toast, growLeaf, readMovement, preloadSheet: (name: keyof typeof sheets) => sheets[name].preload() } })
startReports()
startKeyboard()
startSecondTap()
startInstall()
createRoot(document.getElementById('root')!).render(<StrictMode><Boundary name="app" at="app" whole><App invite={invite} handed={handed} /></Boundary></StrictMode>)
warmScreens()
warmSheets()
startUpdates()
startMornings()
