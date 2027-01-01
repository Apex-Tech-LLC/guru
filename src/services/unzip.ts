export const CALENDAR_LIMIT = 10 * 1024 * 1024
export interface CalendarFile { name: string; text: string }
const broken = () => new Error('GURU could not read this ZIP file. Export it again and try once more.')
const tooLarge = () => new Error('This file is over 10 MB unpacked. Choose a smaller calendar file.')
const table = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1
  return c >>> 0
})
const crc32 = (data: Uint8Array) => {
  let crc = 0xffffffff
  for (const b of data) crc = table[(crc ^ b) & 255] ^ crc >>> 8
  return (crc ^ 0xffffffff) >>> 0
}

/** Bound actual output while reading, including files that lie about their size. */
export async function unzip(input: ArrayBuffer | Uint8Array, limit = CALENDAR_LIMIT): Promise<CalendarFile[]> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (bytes.length > CALENDAR_LIMIT + 1024 * 1024) throw tooLarge()
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const fits = (at: number, length: number) => at >= 0 && length >= 0 && at + length <= bytes.length
  const u16 = (at: number) => { if (!fits(at, 2)) throw broken(); return view.getUint16(at, true) }
  const u32 = (at: number) => { if (!fits(at, 4)) throw broken(); return view.getUint32(at, true) }
  let end = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (u32(i) === 0x06054b50 && i + 22 + u16(i + 20) === bytes.length) { end = i; break }
  }
  if (end < 0 || u16(end + 4) || u16(end + 6) || u16(end + 8) !== u16(end + 10)) throw broken()
  const count = u16(end + 10), centralSize = u32(end + 12), central = u32(end + 16)
  if (central + centralSize !== end || count === 65535) throw broken()
  let cursor = central, unpacked = 0
  const files: CalendarFile[] = []
  const names = new Set<string>()
  for (let i = 0; i < count; i++) {
    if (!fits(cursor, 46) || u32(cursor) !== 0x02014b50) throw broken()
    const flags = u16(cursor + 8), method = u16(cursor + 10), crc = u32(cursor + 16)
    const packed = u32(cursor + 20), size = u32(cursor + 24), nameLength = u16(cursor + 28), extra = u16(cursor + 30), comment = u16(cursor + 32), local = u32(cursor + 42)
    if (size === 0xffffffff || packed === 0xffffffff || local === 0xffffffff || flags & 1 || ![0,8].includes(method) || u16(cursor + 34) || !fits(cursor + 46, nameLength + extra + comment)) throw broken()
    if (size > limit - unpacked) throw tooLarge()
    let name: string
    try { name = new TextDecoder(flags & 2048 ? 'utf-8' : 'windows-1252', { fatal: true }).decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength)) } catch { throw broken() }
    if (names.has(name)) throw broken()
    names.add(name)
    if (!fits(local, 30) || u32(local) !== 0x04034b50 || u16(local + 8) !== method || u16(local + 6) !== flags) throw broken()
    const localName = u16(local + 26), localExtra = u16(local + 28), dataAt = local + 30 + localName + localExtra
    if (localName !== nameLength || dataAt + packed > central || !fits(dataAt, packed)) throw broken()
    if (bytes.subarray(local + 30, local + 30 + localName).some((b,j) => b !== bytes[cursor + 46 + j])) throw broken()
    let data: Uint8Array
    if (method === 0) {
      if (packed !== size) throw broken()
      data = bytes.subarray(dataAt, dataAt + packed)
      unpacked += data.length
    } else {
      if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open ZIP files. Choose an .ics file instead.')
      let decompressor: DecompressionStream
      try { decompressor = new DecompressionStream('deflate-raw') } catch { throw new Error('This browser cannot open ZIP files. Choose an .ics file instead.') }
      const reader = new Blob([bytes.slice(dataAt, dataAt + packed)]).stream().pipeThrough(decompressor).getReader()
      const chunks: Uint8Array[] = []
      let length = 0
      try {
        for (;;) {
          const next = await reader.read()
          if (next.done) break
          length += next.value.length; unpacked += next.value.length
          if (unpacked > limit) { await reader.cancel(); throw tooLarge() }
          chunks.push(next.value)
        }
      } catch (error) {
        await reader.cancel().catch(() => {})
        if (error instanceof Error && error.message.includes('10 MB')) throw error
        throw broken()
      } finally { reader.releaseLock() }
      data = new Uint8Array(length)
      let at = 0
      for (const chunk of chunks) { data.set(chunk, at); at += chunk.length }
    }
    if (data.length !== size || crc32(data) !== crc) throw broken()
    if (/\.ics$/i.test(name) && !name.startsWith('__MACOSX/')) {
      try { files.push({ name, text: new TextDecoder('utf-8', { fatal: true }).decode(data) }) } catch { throw broken() }
    }
    cursor += 46 + nameLength + extra + comment
  }
  if (cursor !== end) throw broken()
  if (!files.length) throw new Error('There is no calendar in this ZIP file. Choose an .ics file or a calendar export.')
  return files
}
