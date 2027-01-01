// Reproduce the reviewer's cold-query benchmark without a server or external requests.
// node tests/unit/inout/cities-perf.mjs; optionally set GURU_PERF_OUTPUT to a scratch JSON path.
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const bundle = await build({ entryPoints: [fileURLToPath(new URL('../../../src/engine/places.ts', import.meta.url))], bundle: true, format: 'iife', globalName: 'citySearch', write: false, define: { 'import.meta.env.BASE_URL': '"/"' } })
const data = JSON.parse(await readFile(new URL('../../../public/data/cities.json', import.meta.url), 'utf8'))
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
try {
  const page = await browser.newPage()
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const result = await page.evaluate(async data => {
    window.fetch = async () => ({ ok: true, json: async () => data })
    const t = performance.now(), loaded = await citySearch.loadCities(), loadMs = performance.now() - t
    const queries = ['sai gon', 'tp hcm', 'tp. hcm', 'hcm city', 'Đà Lạt', 'da lat', 'london', 'paris', 'springfield', 'ny', 'a', 'lodnon']
    const runs = []
    for (let run = 0; run < 2; run++) for (const q of queries) {
      const t = performance.now(), hits = citySearch.searchPlaces(q)
      runs.push({ q, run, ms: performance.now() - t, first: hits[0]?.place.name })
    }
    return { loaded, loadMs, runs }
  }, data)
  result.cpuSlowdown = 4
  result.coldMs = result.runs[0].ms
  result.maxMs = Math.max(...result.runs.map(r => r.ms))
  result.underTarget = result.maxMs < 10
  if (process.env.GURU_PERF_OUTPUT) await writeFile(process.env.GURU_PERF_OUTPUT, JSON.stringify(result, null, 2))
  console.log(JSON.stringify(result, null, 2))
} finally { await browser.close() }
