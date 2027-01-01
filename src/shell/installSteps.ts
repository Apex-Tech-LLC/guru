// What the install sheet says for the browser in the person's hand. Pure: the sheet only draws it.
import type { IconName } from '../parts/icons'
import type { InstallState } from '../pwa/install'

export interface InstallStep { icon: IconName; title: string; text?: string }
export interface InstallPlan {
  title: string; text: string; steps: InstallStep[]
  /** The person has to take what they entered along: the backup step comes first. */
  backup: boolean
  /** The invite code the new place may ask for, the sentence that says where to find it, or the address of GURU to open in the person's own browser. */
  code: { value: string } | { text: string } | { open: 'Safari' | 'your browser' } | null
  /** The steps end in a place of its own (home screen, Dock), where GURU starts empty and the invite code has to follow. */
  home: boolean
  foot: 'backup' | 'install' | 'close'
}
export interface InstallInput {
  userAgent: string; platform: string; touch: number
  install: InstallState; device: 'phone' | 'tablet' | 'computer'
  /** The code that opened GURU here, when GURU knows it. */
  code?: string | null
  /** GURU was put on the home screen during this visit. */
  fresh?: boolean
  /** GURU is open inside another app, and whether a link can lead out of it. */
  inside?: 'open' | 'closed' | null
}

const works = 'works without internet.'
const restore = 'It may ask for your invite code first. Then choose the file you saved.'
/** Chrome, Edge and Firefox on an iPhone are Safari inside and say so only in these words. */
const isIos = ({ userAgent, platform, touch }: InstallInput) => /iPhone|iPad|iPod/.test(userAgent) || /Mac/.test(platform) && touch > 1

/** The two steps that put GURU on an iPhone or iPad. The gate shows them too. */
export function homeSteps(userAgent: string): InstallStep[] {
  const share = /CriOS/.test(userAgent) ? 'Tap Share beside the address, or open the three dots and choose Share.' : /EdgiOS/.test(userAgent) ? 'Open the menu at the bottom and tap Share.' : /FxiOS/.test(userAgent) ? 'Open the menu and tap Share.' : 'In Safari. Some phones hide it behind the three dots.'
  return [{ icon: 'share', title: 'Tap Share', text: share }, { icon: 'home', title: 'Choose “Add to Home Screen”', text: 'Leave “Open as Web App” on, then tap Add.' }]
}

const menu = (text: string): InstallStep => ({ icon: 'more', title: 'Open the menu', text })
const there: InstallStep = { icon: 'star', title: 'Open GURU from there', text: 'Everything you entered is there too.' }
const add = (title: string, text: string): InstallStep => ({ icon: 'home', title, text })

/** Steps of the browsers that can do it by hand, the last one is always "Open GURU from there". */
function browserSteps(userAgent: string): InstallStep[] {
  const android = /Android/.test(userAgent), firefox = /Firefox|Fennec/.test(userAgent)
  if (/SamsungBrowser/.test(userAgent)) return [menu('The three lines at the bottom.'), add('Tap “Add page to”', 'Then “Home screen”.'), there]
  if (android && firefox) return [menu('The three dots beside the address.'), add('Tap “Install”', 'Some versions say “Add to Home screen”.'), there]
  if (android && /Chrome\//.test(userAgent) && !/EdgA|OPR|Opera/.test(userAgent)) return [menu('The three dots beside the address.'), add('Tap “Install and create shortcut”', 'Then “Install”. Older versions say “Add to home screen”.'), there]
  if (!android && /Edg\//.test(userAgent)) return [menu('The three dots at the top right.'), add('Choose “More tools”, then “Apps”', 'Then “Install this site as an app”.'), there]
  if (!android && /Chrome\//.test(userAgent) && !/OPR|Opera/.test(userAgent)) return [menu('The three dots at the top right.'), add('Choose “Cast, save, and share”', 'Then “Install page as app…”.'), there]
  if (firefox && /Windows/.test(userAgent)) return [add('Press “Add tab to taskbar”', 'The button at the right end of the address bar, in newer versions of Firefox.'), there]
  return [{ icon: 'more', title: 'Open the menu of your browser' }, add('Choose “Install” or “Add to home screen”', 'If it has neither, a bookmark works too.'), there]
}

export function installSteps(input: InstallInput): InstallPlan {
  const { userAgent, platform, install, device, fresh, inside } = input, computer = device === 'computer'
  const code = input.code ? { value: input.code } : { text: 'You need your invite code once. It stands in your invitation.' }
  if (install === 'installed') return {
    title: computer ? 'GURU is installed' : 'GURU is on your home screen', steps: [], backup: false, code: null, home: false, foot: 'close',
    text: fresh ? computer ? 'Open it like any other app. Everything you entered is there too.' : 'Open it from there. Everything you entered is there too.' : `It opens like an app and ${works}`,
  }
  const intro = computer
    ? { title: 'Open GURU like an app', text: `It gets its own window and ${works} Everything you entered stays.` }
    : { title: 'Put GURU on your home screen', text: `It opens like an app and ${works} Everything you entered stays.` }
  if (install === 'available') return { ...intro, steps: [], backup: false, code: null, home: false, foot: 'install' }
  if (inside) return insidePlan(input)
  if (isIos(input)) return {
    title: 'Take GURU to your home screen', text: `It opens like an app and ${works} What you entered here does not move by itself, so take it along.`, backup: true, code, home: true, foot: 'backup',
    steps: [{ icon: 'save', title: 'Save a backup', text: `One file, on this ${device === 'tablet' ? 'tablet' : 'phone'}.` }, ...homeSteps(userAgent), { icon: 'star', title: 'Open GURU there and tap “Restore a backup”', text: restore }],
  }
  const mac = /Mac/.test(platform) && /Safari\//.test(userAgent) && !/Chrom|Edg|Firefox|OPR/.test(userAgent)
  if (mac) return {
    title: 'Put GURU in your Dock', text: `It gets its own window and ${works} What you entered here does not move by itself, so take it along.`, backup: true, code, home: true, foot: 'backup',
    steps: [{ icon: 'save', title: 'Save a backup', text: 'One file, in your downloads.' }, add('Choose “File”, then “Add to Dock”', 'In the menu at the top of the screen. It needs macOS Sonoma or newer.'), { icon: 'star', title: 'Open GURU from the Dock and tap “Restore a backup”', text: restore }],
  }
  if (/Firefox/.test(userAgent) && !/Android|Windows/.test(userAgent)) return {
    title: intro.title, text: 'Firefox cannot do this on your computer. A bookmark works just as well, and GURU works without internet there too.', steps: [], backup: false, code: null, home: false, foot: 'close',
  }
  return { ...intro, steps: browserSteps(userAgent), backup: false, code: null, home: false, foot: 'close' }
}

/** Why GURU asks to leave another app's small browser. */
export const insideWhy = 'GURU is open inside another app, which may not keep what you write here.'
/** Where GURU cannot be put on a home screen at all: the way out to the person's own browser comes first. */
function insidePlan({ device, platform, userAgent }: InstallInput): InstallPlan {
  const safari = /iPhone|iPad|iPod/.test(userAgent) || /Mac/.test(platform)
  const way: InstallStep = { icon: 'web', title: safari ? 'Open GURU in Safari' : 'Open GURU in your browser', text: 'Tap the three dots, then “Open in browser”. Or copy the link below.' }
  return safari
    ? { title: 'Open GURU in Safari', text: `${insideWhy} What you entered does not move by itself, so take it along.`, backup: true, home: false, foot: 'backup', code: { open: 'Safari' },
        steps: [{ icon: 'save', title: 'Save a backup', text: `One file, on this ${device === 'tablet' ? 'tablet' : 'phone'}.` }, way, { icon: 'star', title: 'Tap “Restore a backup” there', text: restore }] }
    : { title: 'Open GURU in your browser', text: `${insideWhy} What you entered stays in this app. The sooner you change, the less you write twice.`, backup: false, home: false, foot: 'close', code: { open: 'your browser' },
        steps: [way, { icon: 'star', title: 'Go on there', text: 'GURU starts empty there.' }] }
}
