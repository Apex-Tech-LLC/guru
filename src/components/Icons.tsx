// Line icons drawn for GURU in the Lucide style (no Lucide files copied).
import type { ReactNode } from 'react'

function Svg({ children, size }: { children: ReactNode; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const Icon = {
  today: () => (
    <Svg>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </Svg>
  ),
  plan: () => (
    <Svg>
      <rect x="3.5" y="5" width="17" height="15" rx="1" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </Svg>
  ),
  people: () => (
    <Svg>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M17 14c2.5 0 4.2 2 4.2 5" />
    </Svg>
  ),
  chat: () => (
    <Svg>
      <path d="M4 5h16v11H9l-5 4z" />
    </Svg>
  ),
  me: () => (
    <Svg>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
    </Svg>
  ),
  chev: () => (
    <Svg>
      <path d="M9 6l6 6-6 6" />
    </Svg>
  ),
  back: () => (
    <Svg>
      <path d="M15 6l-6 6 6 6" />
    </Svg>
  ),
  close: () => (
    <Svg>
      <path d="M6 6l12 12M18 6L6 18" />
    </Svg>
  ),
  plus: () => (
    <Svg>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  ),
  send: () => (
    <Svg>
      <path d="M4 12l16-8-6 16-2.5-6.5z" />
    </Svg>
  ),
  calendar: () => (
    <Svg>
      <rect x="3.5" y="5" width="17" height="15" rx="1" />
      <path d="M3.5 10h17M8 3v4M16 3v4M12 13v4M10 15h4" />
    </Svg>
  ),
  mail: () => (
    <Svg>
      <rect x="3" y="5.5" width="18" height="13" rx="1" />
      <path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
    </Svg>
  ),
  /** Neutral sign-in mark for "Continue with Google": a plain globe, not a lock. */
  globe: () => (
    <Svg>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9s1.2-6.4 3.8-9z" />
    </Svg>
  ),
  offline: () => (
    <Svg>
      <path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0M12 19h.01M3 3l18 18" />
    </Svg>
  ),
  refresh: () => (
    <Svg>
      <path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4" />
    </Svg>
  ),
  share: () => (
    <Svg>
      <path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" />
    </Svg>
  ),
  download: () => (
    <Svg>
      <path d="M12 3v12M7 10l5 5 5-5M5 20h14" />
    </Svg>
  ),
  note: () => (
    <Svg>
      <path d="M5 4h10l4 4v12H5z M15 4v4h4M8 12h8M8 16h5" />
    </Svg>
  ),
  key: () => (
    <Svg>
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l8-8M16 7l2 2" />
    </Svg>
  ),
  copy: () => (
    <Svg>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </Svg>
  ),
  bell: () => (
    <Svg>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z M10 21h4" />
    </Svg>
  ),
}
