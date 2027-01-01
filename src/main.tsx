import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { inviteFromUrl, stripInvite } from './engine/betaGate'
import { openSheet, closeSheet, readSheet } from './lib/sheet'
import { setTheme } from './lib/theme'
import { addTo } from './lib/addTo'
import { readNow } from './lib/now'
import { startKeyboard } from './lib/keyboard'
import { App } from './App'
import { parseHash, writeAddress, goTo, readRoute, hrefOf } from './router'
import { warmSheets } from './shell/sheets'
import { screens, warmScreens } from './shell/screens'
import { startUpdates } from './pwa/updates'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/ui.css'
import './styles/leaf.css'
import './styles/shell.css'

const invite = inviteFromUrl(location.search, location.hash)
if (invite) history.replaceState(history.state, '', stripInvite(location.href))
writeAddress(location.hash, { replace: true, sheet: !!history.state?.guruSheet })
window.addEventListener('vite:preloadError', event => { event.preventDefault(); document.documentElement.setAttribute('data-reload-needed', '') })
void screens[parseHash(location.hash).name].preload().catch(() => {})
if (import.meta.env.MODE === 'browser') Object.assign(window, { __guruShell: { goTo, readRoute, hrefOf, parseHash, openSheet, closeSheet, readSheet, setTheme, readNow, addTo } })
startKeyboard()
createRoot(document.getElementById('root')!).render(<StrictMode><App invite={invite} /></StrictMode>)
warmScreens()
warmSheets()
startUpdates()
