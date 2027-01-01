// One browser for the picture scripts: Playwright's own Chromium, or the Edge or Chrome that is already there
import { chromium } from 'playwright'

export const page = new URL('./index.html', import.meta.url).href

export async function launch(args = []) {
  for (const how of [{}, { channel: 'msedge' }, { channel: 'chrome' }]) {
    try { return await chromium.launch({ headless: true, args, ...how }) } catch { /* try the next one */ }
  }
  throw new Error('No Chromium found. Run: npx playwright install chromium')
}
