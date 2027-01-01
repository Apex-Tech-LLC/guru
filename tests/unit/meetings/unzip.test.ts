import { describe, expect, it, vi } from 'vitest'
import { deflateRawSync } from 'node:zlib'
import { unzip } from '../../../src/services/unzip'

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of bytes) { crc ^= byte; for (let j=0;j<8;j++) crc=crc&1 ? 0xedb88320^(crc>>>1) : crc>>>1 }
  return (crc^0xffffffff)>>>0
}
function zip(files: {name:string;text:string;packed?:boolean;lie?:boolean}[]) {
  const locals:Buffer[]=[], central:Buffer[]=[]
  let offset=0
  for (const file of files) {
    const name=Buffer.from(file.name), data=Buffer.from(file.text), payload=file.packed?deflateRawSync(data):data
    const header=Buffer.alloc(30), dir=Buffer.alloc(46)
    header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt16LE(2048,6);header.writeUInt16LE(file.packed?8:0,8);header.writeUInt32LE(crc32(data),14);header.writeUInt32LE(payload.length,18);header.writeUInt32LE(file.lie?1:data.length,22);header.writeUInt16LE(name.length,26)
    dir.writeUInt32LE(0x02014b50);dir.writeUInt16LE(20,4);dir.writeUInt16LE(20,6);dir.writeUInt16LE(2048,8);dir.writeUInt16LE(file.packed?8:0,10);dir.writeUInt32LE(crc32(data),16);dir.writeUInt32LE(payload.length,20);dir.writeUInt32LE(file.lie?1:data.length,24);dir.writeUInt16LE(name.length,28);dir.writeUInt32LE(offset,42)
    locals.push(header,name,payload);central.push(dir,name);offset+=header.length+name.length+payload.length
  }
  const end=Buffer.alloc(22), directories=Buffer.concat(central)
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(directories.length,12);end.writeUInt32LE(offset,16)
  return Buffer.concat([...locals,directories,end])
}
describe('calendar ZIP',()=>{
  it('opens stored and packed calendars with accented names',async()=>{
    const files=[{name:'Work.ics',text:'BEGIN:VCALENDAR\r\nEND:VCALENDAR'},{name:'Gia đình.ics',text:'BEGIN:VCALENDAR\r\nNAME:Hoà\r\nEND:VCALENDAR',packed:true}]
    expect(await unzip(zip(files))).toEqual(files.map(({name,text})=>({name,text})))
  })
  it('refuses broken headers, payloads and CRCs',async()=>{
    const bytes=zip([{name:'Work.ics',text:'hello'}]);bytes[35]^=1
    await expect(unzip(bytes)).rejects.toThrow('could not read');await expect(unzip(bytes.subarray(0,35))).rejects.toThrow('could not read')
  })
  it('stops an expanding entry while reading, even when its declared size lies',async()=>{
    const bytes=zip([{name:'large.ics',text:'x'.repeat(100000),packed:true,lie:true}])
    await expect(unzip(bytes,1000)).rejects.toThrow('10 MB')
  })
  it('counts every unpacked entry against one combined limit',async()=>{
    await expect(unzip(zip([{name:'first.ics',text:'x'.repeat(600)},{name:'other.txt',text:'x'.repeat(600)}]),1000)).rejects.toThrow('10 MB')
  })
  it('explains ZIPs that contain no calendar',async()=>{await expect(unzip(zip([{name:'readme.txt',text:'hello'}]))).rejects.toThrow('no calendar')})
  it('offers an .ics file when the browser cannot decompress ZIP entries',async()=>{
    vi.stubGlobal('DecompressionStream',class { constructor(){throw new TypeError('Unsupported format')} })
    try { await expect(unzip(zip([{name:'work.ics',text:'calendar',packed:true}]))).rejects.toThrow('Choose an .ics file') }
    finally { vi.unstubAllGlobals() }
  })
})
