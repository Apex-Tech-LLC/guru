import { natalChart } from '../../../src/engine/astro'

// Synthetic chart explicitly supplied by SPEC.md; no real person's record.
export const birth = { date: '1988-07-20', time: '07:15', lat: 10.82, lon: 106.63, tz: 'Asia/Ho_Chi_Minh' }
export const sampleChart = () => natalChart(birth)
export const losAngeles = { lat: 34.05, lon: -118.24 }

export function withDeviceZone<T>(zone: string, run: () => T): T {
  const previous = process.env.TZ
  process.env.TZ = zone
  try { return run() } finally {
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
}
