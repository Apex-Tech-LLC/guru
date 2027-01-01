import type { Place } from '../types'

// A small built-in list so city lookup works fully offline. Anything else
// can be entered by hand (latitude, longitude and clock offset).
export const PLACES: Place[] = [
  { name: 'Hà Nội, Vietnam', lat: 21.0285, lon: 105.8542, tz: 'Asia/Bangkok' },
  { name: 'Hồ Chí Minh City, Sài Gòn, Vietnam', lat: 10.7769, lon: 106.7009, tz: 'Asia/Ho_Chi_Minh' },
  { name: 'Đà Nẵng, Vietnam', lat: 16.0544, lon: 108.2022, tz: 'Asia/Ho_Chi_Minh' },
  { name: 'Huế, Vietnam', lat: 16.4637, lon: 107.5909, tz: 'Asia/Ho_Chi_Minh' },
  { name: 'Hải Phòng, Vietnam', lat: 20.8449, lon: 106.6881, tz: 'Asia/Bangkok' },
  { name: 'Cần Thơ, Vietnam', lat: 10.0452, lon: 105.7469, tz: 'Asia/Ho_Chi_Minh' },
  { name: 'Nha Trang, Vietnam', lat: 12.2388, lon: 109.1967, tz: 'Asia/Ho_Chi_Minh' },
  { name: 'Biên Hòa, Vietnam', lat: 10.9574, lon: 106.8429, tz: 'Asia/Ho_Chi_Minh' },
  { name: 'Vũng Tàu, Vietnam', lat: 10.346, lon: 107.0843, tz: 'Asia/Ho_Chi_Minh' },
  { name: 'Đà Lạt, Vietnam', lat: 11.9404, lon: 108.4583, tz: 'Asia/Ho_Chi_Minh' },
  { name: 'New York, USA', lat: 40.7128, lon: -74.006, tz: 'America/New_York' },
  { name: 'Los Angeles, USA', lat: 34.0522, lon: -118.2437, tz: 'America/Los_Angeles' },
  { name: 'Westminster (Orange County), USA', lat: 33.7513, lon: -117.9939, tz: 'America/Los_Angeles' },
  { name: 'San Jose, USA', lat: 37.3382, lon: -121.8863, tz: 'America/Los_Angeles' },
  { name: 'San Francisco, USA', lat: 37.7749, lon: -122.4194, tz: 'America/Los_Angeles' },
  { name: 'San Diego, USA', lat: 32.7157, lon: -117.1611, tz: 'America/Los_Angeles' },
  { name: 'Seattle, USA', lat: 47.6062, lon: -122.3321, tz: 'America/Los_Angeles' },
  { name: 'Portland, USA', lat: 45.5152, lon: -122.6784, tz: 'America/Los_Angeles' },
  { name: 'Houston, USA', lat: 29.7604, lon: -95.3698, tz: 'America/Chicago' },
  { name: 'Dallas, USA', lat: 32.7767, lon: -96.797, tz: 'America/Chicago' },
  { name: 'Austin, USA', lat: 30.2672, lon: -97.7431, tz: 'America/Chicago' },
  { name: 'Chicago, USA', lat: 41.8781, lon: -87.6298, tz: 'America/Chicago' },
  { name: 'Denver, USA', lat: 39.7392, lon: -104.9903, tz: 'America/Denver' },
  { name: 'Phoenix, USA', lat: 33.4484, lon: -112.074, tz: 'America/Phoenix' },
  { name: 'Atlanta, USA', lat: 33.749, lon: -84.388, tz: 'America/New_York' },
  { name: 'Miami, USA', lat: 25.7617, lon: -80.1918, tz: 'America/New_York' },
  { name: 'Boston, USA', lat: 42.3601, lon: -71.0589, tz: 'America/New_York' },
  { name: 'Washington DC, USA', lat: 38.9072, lon: -77.0369, tz: 'America/New_York' },
  { name: 'Philadelphia, USA', lat: 39.9526, lon: -75.1652, tz: 'America/New_York' },
  { name: 'Honolulu, USA', lat: 21.3069, lon: -157.8583, tz: 'Pacific/Honolulu' },
  { name: 'Toronto, Canada', lat: 43.6532, lon: -79.3832, tz: 'America/Toronto' },
  { name: 'Vancouver, Canada', lat: 49.2827, lon: -123.1207, tz: 'America/Vancouver' },
  { name: 'Montréal, Canada', lat: 45.5019, lon: -73.5674, tz: 'America/Toronto' },
  { name: 'Mexico City, Mexico', lat: 19.4326, lon: -99.1332, tz: 'America/Mexico_City' },
  { name: 'São Paulo, Brazil', lat: -23.5505, lon: -46.6333, tz: 'America/Sao_Paulo' },
  { name: 'London, UK', lat: 51.5074, lon: -0.1278, tz: 'Europe/London' },
  { name: 'Paris, France', lat: 48.8566, lon: 2.3522, tz: 'Europe/Paris' },
  { name: 'Berlin, Germany', lat: 52.52, lon: 13.405, tz: 'Europe/Berlin' },
  { name: 'Lisbon, Portugal', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon' },
  { name: 'Madrid, Spain', lat: 40.4168, lon: -3.7038, tz: 'Europe/Madrid' },
  { name: 'Amsterdam, Netherlands', lat: 52.3676, lon: 4.9041, tz: 'Europe/Amsterdam' },
  { name: 'Prague, Czechia', lat: 50.0755, lon: 14.4378, tz: 'Europe/Prague' },
  { name: 'Moscow, Russia', lat: 55.7558, lon: 37.6173, tz: 'Europe/Moscow' },
  { name: 'Dubai, UAE', lat: 25.2048, lon: 55.2708, tz: 'Asia/Dubai' },
  { name: 'Mumbai, India', lat: 19.076, lon: 72.8777, tz: 'Asia/Kolkata' },
  { name: 'Delhi, India', lat: 28.7041, lon: 77.1025, tz: 'Asia/Kolkata' },
  { name: 'Bangkok, Thailand', lat: 13.7563, lon: 100.5018, tz: 'Asia/Bangkok' },
  { name: 'Phnom Penh, Cambodia', lat: 11.5564, lon: 104.9282, tz: 'Asia/Phnom_Penh' },
  { name: 'Vientiane, Laos', lat: 17.9757, lon: 102.6331, tz: 'Asia/Vientiane' },
  { name: 'Singapore', lat: 1.3521, lon: 103.8198, tz: 'Asia/Singapore' },
  { name: 'Kuala Lumpur, Malaysia', lat: 3.139, lon: 101.6869, tz: 'Asia/Kuala_Lumpur' },
  { name: 'Jakarta, Indonesia', lat: -6.2088, lon: 106.8456, tz: 'Asia/Jakarta' },
  { name: 'Manila, Philippines', lat: 14.5995, lon: 120.9842, tz: 'Asia/Manila' },
  { name: 'Hong Kong', lat: 22.3193, lon: 114.1694, tz: 'Asia/Hong_Kong' },
  { name: 'Taipei, Taiwan', lat: 25.033, lon: 121.5654, tz: 'Asia/Taipei' },
  { name: 'Beijing, China', lat: 39.9042, lon: 116.4074, tz: 'Asia/Shanghai' },
  { name: 'Shanghai, China', lat: 31.2304, lon: 121.4737, tz: 'Asia/Shanghai' },
  { name: 'Guangzhou, China', lat: 23.1291, lon: 113.2644, tz: 'Asia/Shanghai' },
  { name: 'Seoul, South Korea', lat: 37.5665, lon: 126.978, tz: 'Asia/Seoul' },
  { name: 'Tokyo, Japan', lat: 35.6762, lon: 139.6503, tz: 'Asia/Tokyo' },
  { name: 'Sydney, Australia', lat: -33.8688, lon: 151.2093, tz: 'Australia/Sydney' },
  { name: 'Melbourne, Australia', lat: -37.8136, lon: 144.9631, tz: 'Australia/Melbourne' },
  { name: 'Auckland, New Zealand', lat: -36.8485, lon: 174.7633, tz: 'Pacific/Auckland' },
]

export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

export interface PlaceHit { place: Place; sub: string }
interface Indexed { hit: PlaceHit; names: string[]; population: number }
const aliases: Record<string, string[]> = {
  'Hồ Chí Minh City': ['sai gon', 'saigon', 'ho chi minh', 'tphcm', 'hcm city'],
  Mumbai: ['bombay'], 'New York': ['nyc'], 'Hà Nội': ['hanoi'],
}
const normalize = (s: string) => fold(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ')
const builtins: Indexed[] = PLACES.map(p => {
  const [city, ...sub] = p.name.split(', ')
  return { hit: { place: { ...p, name: city }, sub: sub.join(', ') }, names: [city, ...(aliases[city] ?? [])].map(normalize), population: 0 }
})
let index = builtins
interface SearchKey { text: string; row: number; rank: number }
function prepare(rows: Indexed[]): SearchKey[] {
  const keys: SearchKey[] = []
  for (const [row, entry] of rows.entries()) {
    const seen = new Set<string>()
    for (const name of entry.names) {
      const words = name.split(' ')
      for (let i = 0; i < words.length; i++) {
        const suffix = words.slice(i).join(' ')
        for (const text of [suffix, suffix.replace(/ /g, '')]) {
          const rank = i === 0 ? 1 : 2, key = `${rank}/${text}`
          if (!seen.has(key)) { keys.push({ text, row, rank }); seen.add(key) }
        }
      }
    }
  }
  return keys.sort((a, b) => a.text < b.text ? -1 : a.text > b.text ? 1 : a.row - b.row)
}
let searchKeys = prepare(index)
let loaded = false
let loading: Promise<'ready' | 'offline'> | undefined

/** At once, including the built-in list before the larger file arrives. */
export function searchPlaces(q: string, limit = 6): PlaceHit[] {
  const query = normalize(q)
  if (!query || !Number.isFinite(limit) || limit <= 0) return []
  const matched = new Map<number, number>()
  for (const q of new Set([query, query.replace(/ /g, '')])) {
    let lo = 0, hi = searchKeys.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (searchKeys[mid].text < q) lo = mid + 1; else hi = mid
    }
    for (let i = lo; i < searchKeys.length && searchKeys[i].text.startsWith(q); i++) {
      const key = searchKeys[i], rank = key.rank === 1 && key.text === q ? 0 : key.rank
      matched.set(key.row, Math.min(matched.get(key.row) ?? 4, rank))
    }
  }
  const hits = [...matched].map(([order, rank]) => ({ row: index[order], rank, order }))
  hits.sort((a, b) => a.rank - b.rank || b.row.population - a.row.population || a.order - b.order)
  return hits.slice(0, Math.min(100, Math.floor(limit))).map(h => h.row.hit)
}

type Row = [string, string, string, number, number, number, number, string[]]
function checked(data: unknown): { zones: string[]; rows: Row[] } | null {
  if (!data || typeof data !== 'object') return null
  const d = data as { version?: unknown; zones?: unknown; rows?: unknown }
  if (d.version !== 1 || !Array.isArray(d.zones) || !d.zones.length || d.zones.length > 1000 || !d.zones.every(z => typeof z === 'string' && z.length < 100) || !Array.isArray(d.rows) || !d.rows.length || d.rows.length > 100000) return null
  const zones = d.zones as string[]
  // Validate zone names once, not once per city or keypress.
  try { for (const zone of zones) new Intl.DateTimeFormat('en', { timeZone: zone }) } catch { return null }
  for (const row of d.rows) {
    if (!Array.isArray(row) || row.length !== 8 || !row.slice(0, 3).every(s => typeof s === 'string' && s.length < 200) || !row[0] ||
      !/^[A-Z]{2}$/.test(row[2]) || !Number.isFinite(row[3]) || Math.abs(row[3]) > 90 || !Number.isFinite(row[4]) || Math.abs(row[4]) > 180 ||
      !Number.isInteger(row[5]) || row[5] < 0 || row[5] >= zones.length || !Number.isInteger(row[6]) || row[6] < 0 ||
      !Array.isArray(row[7]) || row[7].length > 100 || !row[7].every(s => typeof s === 'string' && s.length < 200)) return null
  }
  return { zones, rows: d.rows as Row[] }
}

/** Missing, damaged and offline data leave the built-ins usable; a later focus can retry. */
export function loadCities(): Promise<'ready' | 'offline'> {
  if (loaded) return Promise.resolve('ready')
  if (loading) return loading
  loading = (async () => {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}data/cities.json`)
      if (!response.ok) return 'offline' as const
      const data = checked(await response.json())
      if (!data) return 'offline' as const
      const countries = new Intl.DisplayNames(['en'], { type: 'region' })
      const next = builtins.map(b => ({ ...b, names: [...b.names] }))
      const original = [...next]
      for (const [name, admin, country, lat, lon, zoneIndex, population, local] of data.rows) {
        const names = [name, ...local].map(normalize)
        const builtin = original.find(b => Math.abs(b.hit.place.lat - lat) < 0.5 && Math.abs(b.hit.place.lon - lon) < 0.5 && b.names.some(n => names.includes(n) || n.startsWith(names[0] + ' ')))
        // GeoNames uses modern Vietnam's zone; the north needs Bangkok's clock history.
        const tz = country === 'VN' ? lat > 17 ? 'Asia/Bangkok' : 'Asia/Ho_Chi_Minh' : data.zones[zoneIndex]
        let nation: string
        try { nation = countries.of(country) ?? country } catch { nation = country }
        if (builtin) {
          builtin.population = population
          builtin.names.push(...names)
          builtin.hit = { place: builtin.hit.place, sub: [admin, nation].filter(Boolean).join(', ') }
          continue
        }
        next.push({ hit: { place: { name, lat, lon, tz }, sub: [admin, nation].filter(Boolean).join(', ') }, names, population })
      }
      const keys = prepare(next)
      index = next; searchKeys = keys; loaded = true
      return 'ready' as const
    } catch { return 'offline' as const }
    finally { loading = undefined }
  })()
  return loading
}

export function placesInZone(zone: string, limit = 6): PlaceHit[] {
  return index.filter(r => r.hit.place.tz === zone).sort((a, b) => b.population - a.population).slice(0, Math.max(0, limit)).map(r => r.hit)
}

export function findPlace(name: string): Place | undefined {
  const t = fold(name)
  return PLACES.find((p) => fold(p.name) === t) ?? searchPlaces(name, 1)[0]?.place
}

export function inVietnam(place: Place | null | undefined): boolean {
  if (!place) return false
  return place.tz === 'Asia/Ho_Chi_Minh' || place.tz === 'Asia/Saigon' || /Vietnam|Việt Nam/i.test(place.name)
    || place.tz === 'Asia/Bangkok' && place.lat >= 17 && place.lon >= (place.lat >= 19.5 ? 102 : 105)
}

export function subOf(place: Place): string {
  const name = fold(place.name.split(',')[0].trim())
  return index.find(({ hit }) => fold(hit.place.name) === name
    && Math.abs(hit.place.lat - place.lat) <= .01
    && Math.abs(hit.place.lon - place.lon) <= .01)?.hit.sub ?? ''
}

export function nearestPlace(lat: number, lon: number): PlaceHit | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  const radians = Math.PI / 180
  let best: PlaceHit | null = null, distance = Infinity
  for (const { hit } of index) {
    const a = Math.sin((hit.place.lat - lat) * radians / 2) ** 2
      + Math.cos(lat * radians) * Math.cos(hit.place.lat * radians)
      * Math.sin((hit.place.lon - lon) * radians / 2) ** 2
    const km = 12742 * Math.asin(Math.sqrt(Math.min(1, a)))
    if (km < distance) { best = hit; distance = km }
  }
  return best
}

export function readPosition(text: string): number[] {
  const source = text.trim().replace(/[−–—]/g, '-')
  const number = '[+-]?(?:\\d+(?:[.,]\\d+)?|\\.\\d+)'
  const token = new RegExp(`([NSEW])\\s*(${number})\\s*°?|(${number})\\s*°?\\s*([NSEW])?`, 'gi')
  const points: { value: number; axis?: 'lat' | 'lon' }[] = []
  let end = 0
  for (const match of source.matchAll(token)) {
    if (!/^[,;\s]*$/.test(source.slice(end, match.index))) return []
    const direction = (match[1] ?? match[4])?.toUpperCase()
    let value = Number((match[2] ?? match[3]).replace(',', '.'))
    if (!Number.isFinite(value)) return []
    if (direction) value = Math.abs(value) * ('SW'.includes(direction) ? -1 : 1)
    points.push({ value, axis: direction ? ('NS'.includes(direction) ? 'lat' : 'lon') : undefined })
    end = match.index! + match[0].length
  }
  if (!points.length || points.length > 2 || !/^[,;\s]*$/.test(source.slice(end))) return []
  if (points.length === 2) {
    if (points[0].axis && points[0].axis === points[1].axis) return []
    if (points[0].axis === 'lon' || points[1].axis === 'lat') points.reverse()
  }
  return points.map(p => p.value)
}
