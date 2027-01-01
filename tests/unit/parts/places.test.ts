import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readPosition } from '../../../src/engine/places'

const raw = JSON.parse(
  readFileSync(new URL('../../../public/data/cities.json', import.meta.url), 'utf8'),
)
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})
const loaded = async (data = raw) => {
  const places = await import('../../../src/engine/places')
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => data })),
  )
  expect(await places.loadCities()).toBe('ready')
  return places
}
describe('typing and checking a place', () => {
  it('reads decimal dots, decimal commas, signed numbers and map-app coordinates from either hemisphere', () => {
    const examples: [string, number[]][] = [
      ['10.8231, 106.6297', [10.8231, 106.6297]],
      ['10,8231; 106,6297', [10.8231, 106.6297]],
      ['10,8231 106,6297', [10.8231, 106.6297]],
      ['10.8231,106.6297', [10.8231, 106.6297]],
      ['10,8231,106,6297', [10.8231, 106.6297]],
      ['-36.8485,-.5', [-36.8485, -0.5]],
      ['34.05223° N, 118.24368° W', [34.05223, -118.24368]],
      ['W 118.24368 N 34.05223', [34.05223, -118.24368]],
      ['151.2093° E; 33.8688° S', [-33.8688, 151.2093]],
      ['23,5505 S 46,6333 W', [-23.5505, -46.6333]],
      ['N 48.8566 E 2.3522', [48.8566, 2.3522]],
      ['−36.8485, 174.7633', [-36.8485, 174.7633]],
      ['–6,2088; 106,8456', [-6.2088, 106.8456]],
      ['−118,24368°', [-118.24368]],
      ['S 0.5', [-0.5]],
      ['E .5', [0.5]],
      ['', []],
      ['not a position', []],
      ['10 20 30', []],
      ['10 N 20 N', []],
      ['10..2', []],
    ]
    for (const [text, expected] of examples) expect(readPosition(text), text).toEqual(expected)
  })
  it('keeps the exact region of same-name cities and never borrows another city’s second line', async () => {
    const places = await loaded()
    for (const name of ['Springfield', 'Portland', 'San Jose', 'Birmingham', 'Cambridge']) {
      const hits = places
        .searchPlaces(name, 100)
        .filter((hit) => places.fold(hit.place.name) === places.fold(name))
      expect(hits.length, name).toBeGreaterThan(1)
      for (const hit of hits) expect(places.subOf(hit.place)).toBe(hit.sub)
      expect(new Set(hits.map((hit) => places.subOf(hit.place))).size, name).toBeGreaterThan(1)
      expect(places.subOf({ ...hits[0].place, lat: 90, lon: 180 })).toBe('')
    }
    expect(places.subOf({ name: 'Unlisted village', lat: 10, lon: 10 })).toBe('')
  })
  it('finds the nearest loaded city and its clock, offers all browser zones, and keeps a manual zone', async () => {
    const places = await loaded()
    const { positionDetails, timeZones } = await import('../../../src/parts/PlaceField')
    for (const name of ['Los Angeles', 'São Paulo', 'Sydney', 'Auckland', 'Lagos', 'Warsaw']) {
      const hit = places.searchPlaces(name, 20).find((p) => p.place.name === name)!
      expect(places.nearestPlace(hit.place.lat + 0.001, hit.place.lon + 0.001)?.place.name).toBe(
        name,
      )
    }
    const idaho = positionDetails('44,00', '−116,75')!
    expect(idaho.zone).toBe('America/Boise')
    expect(positionDetails('34.05223 N', '118.24368 W')?.near?.sub).toBe(
      'California, United States',
    )
    expect(positionDetails('44', '-116.75', 'Europe/Warsaw')?.zone).toBe('Europe/Warsaw')
    expect(positionDetails('-33.8688', '151.2093', 'Europe/Warsaw')?.zone).toBe('Europe/Warsaw')
    expect(timeZones()).toEqual([...new Set(timeZones())].sort())
    expect(timeZones()).toEqual(
      expect.arrayContaining(['Africa/Lagos', 'Europe/Warsaw', 'America/Boise']),
    )
    for (const pair of [
      ['91', '10'],
      ['10', '-181'],
      ['NaN', '1'],
      ['', '1'],
    ])
      expect(positionDetails(...(pair as [string, string]))).toBeNull()
  })
  it('uses spherical distances near the poles and across the date line', async () => {
    const places = await loaded({
      version: 1,
      zones: ['UTC'],
      rows: [
        ['Polar east', '', 'NO', 80, 4, 0, 100, []],
        ['Polar south', '', 'NO', 78, 0, 0, 100, []],
        ['Island east', '', 'FJ', -17, 179.8, 0, 100, []],
        ['Island west', '', 'FJ', -17, -175, 0, 100, []],
      ],
    })
    expect(places.nearestPlace(80, 0)?.place.name).toBe('Polar east')
    expect(places.nearestPlace(-17, -179.9)?.place.name).toBe('Island east')
    expect(places.nearestPlace(NaN, 0)).toBeNull()
  })
  it('keeps quiet while loading and gives the offline sentence without losing manual entry', async () => {
    const places = await import('../../../src/engine/places')
    const { placeSearchMessage } = await import('../../../src/parts/PlaceField')
    let reject!: (reason: Error) => void
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise((_, no) => {
            reject = no
          }),
      ),
    )
    const waiting = places.loadCities()
    expect(placeSearchMessage('small town', 'loading')).toBeNull()
    expect(placeSearchMessage('small town', 'idle')).toBeNull()
    expect(places.searchPlaces('small town')).toEqual([])
    reject(new Error('offline'))
    expect(await waiting).toBe('offline')
    expect(placeSearchMessage('small town', 'offline')).toBe(
      'GURU needs the internet once to find smaller towns.',
    )
    expect(placeSearchMessage('small town', 'ready')).toContain("GURU doesn't know “small town”.")
    expect(places.readPosition('34.05223° N, 118.24368° W')).toEqual([34.05223, -118.24368])
  })
})
