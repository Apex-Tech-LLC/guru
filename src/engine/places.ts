import type { Place } from '../types'

// A small built-in list so city lookup works fully offline. Anything else
// can be entered by hand (latitude, longitude and clock offset).
export const PLACES: Place[] = [
  { name: 'Hà Nội, Vietnam', lat: 21.0285, lon: 105.8542, tz: 'Asia/Bangkok' },
  { name: 'Hồ Chí Minh City (Sài Gòn), Vietnam', lat: 10.7769, lon: 106.7009, tz: 'Asia/Ho_Chi_Minh' },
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

function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

/** Finds cities by name, ignoring accents (so "da nang" finds "Đà Nẵng"). */
export function searchPlaces(q: string, limit = 6): Place[] {
  const t = fold(q.trim())
  if (!t) return []
  const starts = PLACES.filter((p) => fold(p.name).startsWith(t))
  const has = PLACES.filter((p) => !starts.includes(p) && fold(p.name).includes(t))
  return [...starts, ...has].slice(0, limit)
}

export function findPlace(name: string): Place | undefined {
  const t = fold(name)
  return PLACES.find((p) => fold(p.name) === t) ?? searchPlaces(name, 1)[0]
}
