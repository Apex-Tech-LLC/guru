// Hash routes: #/today #/plan #/people #/people/<id> #/chat #/me #/signin
import { useSyncExternalStore } from 'react'

export type Tab = 'today' | 'plan' | 'people' | 'chat' | 'me'

export interface Route {
  name: Tab | 'signin'
  parts: string[]
  query: URLSearchParams
}

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#\/?/, '')
  const [path, q = ''] = h.split('?')
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent)
  const head = parts[0] as Route['name']
  const known: Route['name'][] = ['today', 'plan', 'people', 'chat', 'me', 'signin']
  return { name: known.includes(head) ? head : 'today', parts: parts.slice(1), query: new URLSearchParams(q) }
}

function subscribe(l: () => void) {
  window.addEventListener('hashchange', l)
  return () => window.removeEventListener('hashchange', l)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash, () => '')
  return parseHash(hash)
}
