import { insideApp, isIos, isStandalone } from './device'

export type FileResult = 'shared' | 'downloaded' | 'cancelled' | 'failed'

export async function saveFile(name: string, content: string | Blob, type: string, options: { share?: boolean } = {}): Promise<FileResult> {
  let url: string | undefined, link: HTMLAnchorElement | undefined, handed = false
  // In GURU on an iPhone's home screen a download opens a page without a way back (WebKit bug 290847), and inside another app a download goes nowhere, so there a file is only ever shared.
  const onlyShare = typeof navigator !== 'undefined' && (isIos() && isStandalone() || insideApp() !== null)
  try {
    const file = new File([content], name, { type })
    try {
      if ((onlyShare || options.share !== false) && typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] })
        return 'shared'
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'cancelled'
    }
    if (onlyShare) return 'failed'
    url = URL.createObjectURL(file)
    link = document.createElement('a')
    link.href = url; link.download = name
    document.body.append(link); link.click()
    handed = true
    const downloadUrl = url
    // Safari may ask the person before it takes the file.
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 60000)
    return 'downloaded'
  } catch { return 'failed' }
  finally { link?.remove(); if (url && !handed) URL.revokeObjectURL(url) }
}
