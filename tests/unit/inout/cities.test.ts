import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })
describe('city search workflow', () => {
  it('answers from built-ins immediately and keeps working offline or with damaged data', async () => {
    const cities = await import('../../../src/engine/places')
    expect(cities.PLACES.length).toBeGreaterThanOrEqual(60)
    for (const query of ['sai gon', 'saigon', 'ho chi minh', 'tphcm']) expect(cities.searchPlaces(query)[0].place.tz).toBe('Asia/Ho_Chi_Minh')
    expect(cities.searchPlaces('da nang')[0].place.name).toBe('Đà Nẵng')
    expect(cities.searchPlaces('Đà Nẵng')[0].place.name).toBe('Đà Nẵng')
    expect(cities.searchPlaces('bombay')[0].place.name).toBe('Mumbai')
    expect(cities.searchPlaces('nyc')[0].place.name).toBe('New York')
    expect(cities.searchPlaces('not-a-real-city-xyz')).toEqual([])
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce({ ok: true, json: async () => ({ version: 1, zones: ['Bad/Clock'], rows: [] }) }).mockResolvedValueOnce({ ok: true, json: async () => ({ version: 1, zones: ['UTC'], rows: [['Broken', '', 'VN', 1000, 0, 0, 0, []]] }) })
    vi.stubGlobal('fetch', fetch)
    for (let i = 0; i < 3; i++) expect(await cities.loadCities()).toBe('offline')
    expect(cities.searchPlaces('ha noi')[0].place.tz).toBe('Asia/Bangkok')
    expect(cities.placesInZone('America/New_York').some(p => p.place.name === 'New York')).toBe(true)
  })

  it('loads the full validated list, disambiguates names and searches under 10 ms per keystroke', async () => {
    const raw = readFileSync(new URL('../../../public/data/cities.json', import.meta.url))
    const data = JSON.parse(raw.toString())
    expect(raw.length).toBeLessThan(900000)
    expect(gzipSync(raw).length).toBeLessThan(380000)
    expect(data.rows.length).toBeGreaterThan(10000)
    const cities = await import('../../../src/engine/places')
    const fetch = vi.fn(async () => ({ ok: true, json: async () => data }))
    vi.stubGlobal('fetch', fetch)
    expect(await cities.loadCities()).toBe('ready')
    expect(await cities.loadCities()).toBe('ready')
    expect(fetch).toHaveBeenCalledTimes(1)
    const springfields = cities.searchPlaces('Springfield', 30).filter(p => p.place.name === 'Springfield')
    expect(springfields.length).toBeGreaterThan(1)
    expect(new Set(springfields.map(p => p.sub)).size).toBeGreaterThan(1)
    expect(cities.searchPlaces('Hai Duong')[0].place.tz).toBe('Asia/Bangkok')
    expect(cities.searchPlaces('nyc')[0].place.tz).toBe('America/New_York')
    const queries = ['d', 'da', 'da n', 'da na', 'da nan', 'da nang', 's', 'sa', 'sai', 'sai g', 'sai go', 'sai gon', 'b', 'bo', 'bom', 'bomba', 'bombay', 'nyc', 'Paris', 'Springfield']
    for (const q of queries) cities.searchPlaces(q) // warm code before measuring interactive work
    let worst = 0
    for (let round = 0; round < 5; round++) for (const q of queries) {
      const start = performance.now()
      cities.searchPlaces(q)
      worst = Math.max(worst, performance.now() - start)
    }
    console.log(`Full city list: ${data.rows.length} rows, ${raw.length} raw / ${gzipSync(raw).length} gzip bytes; slowest key: ${worst.toFixed(2)} ms`)
    expect(worst).toBeLessThan(10)
  })
})
