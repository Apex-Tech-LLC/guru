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
/** Safari, also on a Mac, deletes what a website saved after seven days without a visit. An app on the home screen or in the Dock counts its own days and keeps it. Null where nothing is deleted. */
export function keepNote(): { title: string; text: string } | null {
  const mac = /Mac/.test(navigator.platform) && /Safari\//.test(navigator.userAgent) && !/Chrom|Edg|Firefox|OPR/.test(navigator.userAgent)
  if (isStandalone() || !isIos() && !mac) return null
  return { title: isIos() ? 'Put GURU on your home screen' : 'Put GURU in your Dock', text: `${browserWord()} deletes what is saved here when you stay away for seven days.` }
}
export function deviceWord(): 'phone' | 'tablet' | 'computer' {
  if (/iPad/.test(navigator.userAgent) || isIos() && !/iPhone|iPod/.test(navigator.userAgent)) return 'tablet'
  if (/iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent)) return 'phone'
  return /Android|Tablet/i.test(navigator.userAgent) ? 'tablet' : 'computer'
}
