// GeoNames cities15000, CC BY 4.0: https://www.geonames.org/export/
// Run with node scripts/make-cities.mjs. No runtime request leaves the app.
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync, inflateRawSync } from 'node:zlib'

const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0
const temp = await mkdtemp(join(tmpdir(), 'guru-cities-'))
try {
  for (const name of ['cities15000.zip', 'admin1CodesASCII.txt']) {
    const response = await fetch(`https://download.geonames.org/export/dump/${name}`)
    if (!response.ok) throw new Error(`GeoNames returned ${response.status} for ${name}`)
    await writeFile(join(temp, name), Buffer.from(await response.arrayBuffer()))
  }
  const admins = new Map((await readFile(join(temp, 'admin1CodesASCII.txt'), 'utf8')).trim().split('\n').map(line => {
    const [code, name] = line.split('\t'); return [code, name]
  }))
  // Read the one text entry from ZIP's central directory (sizes can be in a data descriptor).
  const zip = await readFile(join(temp, 'cities15000.zip'))
  let contents
  for (let p = 0; p < zip.length - 46; p++) {
    if (zip.readUInt32LE(p) !== 0x02014b50) continue
    const name = zip.toString('utf8', p + 46, p + 46 + zip.readUInt16LE(p + 28))
    if (name !== 'cities15000.txt') continue
    const offset = zip.readUInt32LE(p + 42), size = zip.readUInt32LE(p + 20)
    const start = offset + 30 + zip.readUInt16LE(offset + 26) + zip.readUInt16LE(offset + 28)
    const compressed = zip.subarray(start, start + size)
    contents = (zip.readUInt16LE(p + 10) === 0 ? compressed : inflateRawSync(compressed)).toString('utf8')
    break
  }
  if (!contents) throw new Error('GeoNames ZIP has no cities15000.txt entry')
  const cities = []
  for (const line of contents.trim().split('\n')) {
    const f = line.split('\t'), population = Number(f[14]), country = f[8], lat = Number(f[4])
    if (!(population > 40000 || country === 'VN')) continue
    const name = f[1], normalized = fold(name)
    // Keep short Latin/local aliases with distinct search spellings. Transliteration is already in search.
    const aliases = [...new Set([f[2], ...f[3].split(',')].filter(a => a && a.length <= 40 && /^[\p{Script=Latin}\p{M}\d .’'()-]+$/u.test(a) && fold(a) !== normalized))]
      .sort((a, b) => a.length - b.length || compare(a, b)).slice(0, 2)
    // Bound aliases, not coverage: keep every qualifying city, local names in Vietnam,
    // and alternate spellings of large cities. Search itself removes accents.
    if (population < 500000 && country !== 'VN') aliases.length = 0
    if (f[0] === '1566083') aliases.push('Saigon', 'Sai Gon', 'Ho Chi Minh', 'TPHCM')
    if (f[0] === '1275339') aliases.push('Bombay')
    if (f[0] === '5128581') aliases.push('NYC')
    const zone = country === 'VN' ? lat > 17 ? 'Asia/Bangkok' : 'Asia/Ho_Chi_Minh' : f[17]
    const admin = (admins.get(`${country}.${f[10]}`) ?? f[10]).replace(/(?: Province| Region| Department| Oblast| Governorate| Prefecture| Municipality| County)$/, '')
    // 0.01 degree locates the city to about 1 km; built-ins retain their exact coordinates.
    cities.push([name, admin, country, +lat.toFixed(country === 'VN' ? 4 : 2), +Number(f[5]).toFixed(2), zone, population, [...new Set(aliases)].sort(compare)])
  }
  cities.sort((a, b) => compare(a[2], b[2]) || compare(a[0], b[0]) || compare(a[1], b[1]) || a[3] - b[3] || a[4] - b[4])
  const zones = [...new Set(cities.map(c => c[5]))].sort(compare)
  const rows = cities.map(c => [...c.slice(0, 5), zones.indexOf(c[5]), ...c.slice(6)])
  const bytes = Buffer.from(JSON.stringify({ version: 1, zones, rows }) + '\n')
  const output = fileURLToPath(new URL('../public/data/cities.json', import.meta.url))
  await mkdir(fileURLToPath(new URL('../public/data/', import.meta.url)), { recursive: true })
  await writeFile(output, bytes)
  console.log(`${rows.length} cities (${rows.filter(r => r[2] === 'VN').length} in Vietnam), ${zones.length} zones; ${bytes.length} raw bytes; ${gzipSync(bytes).length} gzip bytes.`)
} finally {
  // temp is the exact directory created above; never remove a caller-supplied path.
  await rm(temp, { recursive: true, force: true })
}
