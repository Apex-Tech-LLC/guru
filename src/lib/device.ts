export function isIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1
}
export function isStandalone(): boolean {
  return !!(navigator as Navigator & { standalone?: boolean }).standalone || !!window.matchMedia?.('(display-mode: standalone)').matches
}
export function deviceWord(): 'phone' | 'tablet' | 'computer' {
  if (/iPad/.test(navigator.userAgent) || isIos() && !/iPhone|iPod/.test(navigator.userAgent)) return 'tablet'
  if (/iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent)) return 'phone'
  return /Android|Tablet/i.test(navigator.userAgent) ? 'tablet' : 'computer'
}
