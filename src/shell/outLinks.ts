// The ways out of another app's small browser to the person's own: one link for each, and the plain address to copy.
export interface OutLinks {
  /** host and path, without https:// and the slash at the end */
  shown: string
  /** the whole link, with the invite when GURU knows it */
  copy: string
  safari: string
  android: string
}
export function outLinks(code: string | null, { host, pathname }: { host: string; pathname: string } = location): OutLinks {
  const where = host + pathname, query = code ? `?invite=${encodeURIComponent(code)}` : ''
  return {
    shown: where.replace(/\/$/, ''),
    copy: `https://${where}${query}`,
    safari: `x-safari-https://${where}${query}`,
    // No package, so the person's own browser opens it
    android: `intent://${where}${query}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`,
  }
}
