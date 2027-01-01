export function isIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1
}
export function isStandalone(): boolean {
  return !!(navigator as Navigator & { standalone?: boolean }).standalone || !!window.matchMedia?.('(display-mode: standalone)').matches
}
/** Only Safari is called by its name: the other browsers on an iPhone delete just the same, but people know them as something else. */
export function browserWord(): 'Safari' | 'This browser' {
  return /CriOS|EdgiOS|FxiOS/.test(navigator.userAgent) ? 'This browser' : 'Safari'
}
const CHAT_APPS = /Instagram|Barcelona|FBAN|FBAV|FB_IAB|IABMV|Messenger/
const OTHER_APPS = /Zalo|Viber|Line\/|KAKAOTALK|MicroMessenger|musical_ly|trill_|ultralite|Bytedance|LinkedInApp|Snapchat|Twitter|Pinterest|GSA\//
const REAL_BROWSERS = /Version\/|CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|OPX\/|DuckDuckGo|Ddg\/|Brave|YaBrowser|Focus\//
/** GURU in the small browser of another app (Instagram, Messenger, Zalo …), told by the user agent. 'closed': no link leads out of it. 'open': a link can. Null in a browser of its own, and always on the home screen.
    The apps are looked at first: current versions of Instagram and Facebook carry Safari/604.1 too. */
export function insideApp(userAgent = navigator.userAgent): 'open' | 'closed' | null {
  const way = inApp(userAgent)
  return way && !isStandalone() ? way : null
}
function inApp(userAgent: string): 'open' | 'closed' | null {
  const ios = /iPhone|iPad|iPod/.test(userAgent)
  if (CHAT_APPS.test(userAgent)) return ios ? 'closed' : 'open'
  if (OTHER_APPS.test(userAgent) || /Android/.test(userAgent) && /; wv\)/.test(userAgent)) return 'open'
  // Telegram and others show no name at all, only that there is no Safari: no "Version/" and no browser of its own
  return ios && !REAL_BROWSERS.test(userAgent) ? 'open' : null
}
/** The gate `gateapp` stands on an iPhone, an iPad or an Android phone inside another app. */
export function onlyInsideApp(): boolean { return insideApp() !== null && (isIos() || /Android/.test(navigator.userAgent)) }
/** Safari, also on a Mac, deletes what a website saved after seven days without a visit. An app on the home screen or in the Dock counts its own days and keeps it. Another app may not keep it at all. Null where nothing is deleted. */
export function keepNote(): { title: string; text: string } | null {
  if (insideApp()) return { title: isIos() ? 'Open GURU in Safari' : 'Open GURU in your browser', text: 'It is open inside another app, which may not keep what you write.' }
  const mac = /Mac/.test(navigator.platform) && /Safari\//.test(navigator.userAgent) && !/Chrom|Edg|Firefox|OPR/.test(navigator.userAgent)
  if (isStandalone() || !isIos() && !mac) return null
  return { title: isIos() ? 'Put GURU on your home screen' : 'Put GURU in your Dock', text: `${browserWord()} deletes what is saved here when you stay away for seven days.` }
}
export function deviceWord(): 'phone' | 'tablet' | 'computer' {
  if (/iPad/.test(navigator.userAgent) || isIos() && !/iPhone|iPod/.test(navigator.userAgent)) return 'tablet'
  if (/iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent)) return 'phone'
  return /Android|Tablet/i.test(navigator.userAgent) ? 'tablet' : 'computer'
}
