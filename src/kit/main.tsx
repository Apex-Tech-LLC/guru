import { createRoot } from 'react-dom/client'
import { Kit } from './Kit'
import { TryParts } from './TryParts'
import '../styles/fonts.css'
import '../styles/tokens.css'
import '../styles/base.css'
import '../styles/ui.css'
import '../styles/leaf.css'
import '../styles/shell.css'
import '../styles/screens/today.css'
import '../styles/screens/plan.css'
import '../styles/screens/people.css'
import '../styles/screens/meetings.css'
import '../styles/screens/ask.css'
import '../styles/screens/me.css'
import '../styles/screens/charts.css'
import '../styles/screens/welcome.css'
import '../styles/screens/kit.css'
const query = new URLSearchParams(location.search)
document.documentElement.dataset.theme = query.get('t') ?? 'light'
document.documentElement.dataset.day = query.get('v') ?? 'thu'
createRoot(document.getElementById('root')!).render(
  <div className="g-app">{query.has('try') ? <TryParts /> : <Kit />}</div>,
)
void document.fonts.ready.then(() => {
  requestAnimationFrame(() => {
    document.documentElement.dataset.ready = '1'
  })
})
