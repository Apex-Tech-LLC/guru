import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fileTypes, saveFile } from '../../../src/lib/file'

let link: { href: string; download: string; click: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> }
beforeEach(() => {
  vi.useFakeTimers()
  link = { href: '', download: '', click: vi.fn(), remove: vi.fn() }
  vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } })
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
describe('one way to hand out a file', () => {
  it('shares strings and blobs with the requested name and type, within the tap', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { canShare: () => true, share })
    for (const content of ['Keep these words.', new Blob(['A picture'], { type: 'image/png' })]) {
      const pending = saveFile('day.png', content, 'image/png')
      expect(share).toHaveBeenCalled()
      expect(await pending).toBe('shared')
      const file = share.mock.calls.at(-1)![0].files[0] as File
      expect(file.name).toBe('day.png'); expect(file.type).toBe('image/png')
      expect(await file.text()).toBe(typeof content === 'string' ? content : await content.text())
    }
    expect(link.click).not.toHaveBeenCalled()
  })
  it('downloads when sharing is unavailable, refused or broken, and keeps the URL for a minute', async () => {
    for (const share of [
      {}, { canShare: () => false, share: vi.fn() },
      { canShare: () => { throw new Error('No capability') }, share: vi.fn() },
      { canShare: () => true, share: () => Promise.reject(new DOMException('No permission', 'NotAllowedError')) },
      { canShare: () => true, share: () => Promise.reject(new Error('Share failed')) },
    ]) {
      vi.stubGlobal('navigator', share)
      expect(await saveFile('notes.txt', 'Keep these words.', 'text/plain')).toBe('downloaded')
      expect(link.href).toBe('blob:file'); expect(link.download).toBe('notes.txt')
      expect(await (vi.mocked(URL.createObjectURL).mock.calls.at(-1)![0] as Blob).text()).toBe('Keep these words.')
    }
    expect(link.click).toHaveBeenCalledTimes(5)
    await vi.advanceTimersByTimeAsync(59999)
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(5)
  })
  it('does nothing after the person cancels and reports a failed download without leaking its URL', async () => {
    vi.stubGlobal('navigator', { canShare: () => true, share: () => Promise.reject(new DOMException('Closed', 'AbortError')) })
    expect(await saveFile('notes.txt', 'Keep this.', 'text/plain')).toBe('cancelled')
    expect(URL.createObjectURL).not.toHaveBeenCalled(); expect(link.click).not.toHaveBeenCalled()
    vi.stubGlobal('navigator', {})
    link.click.mockImplementation(() => { throw new Error('Download failed') })
    expect(await saveFile('notes.txt', 'Keep this.', 'text/plain')).toBe('failed')
    expect(link.remove).toHaveBeenCalled(); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:file')
  })
  it('never downloads in GURU on an iPhone\'s home screen, where a download has no way back', async () => {
    const phone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1', platform: 'iPhone', standalone: true }
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...phone, canShare: () => true, share })
    expect(await saveFile('day.png', 'A picture', 'image/png', { share: false })).toBe('shared')
    for (const broken of [{}, { canShare: () => false, share }, { canShare: () => true, share: () => Promise.reject(new DOMException('No permission', 'NotAllowedError')) }]) {
      vi.stubGlobal('navigator', { ...phone, ...broken })
      expect(await saveFile('notes.txt', 'Keep this.', 'text/plain')).toBe('failed')
    }
    expect(link.click).not.toHaveBeenCalled()
    // Safari itself has a list of downloads, so there the picture may go into it.
    vi.stubGlobal('navigator', { ...phone, standalone: false, canShare: () => true, share }); vi.stubGlobal('window', {})
    expect(await saveFile('day.png', 'A picture', 'image/png', { share: false })).toBe('downloaded')
    expect(share).toHaveBeenCalledTimes(1)
  })
  it('never downloads inside another app, where a file goes nowhere, and does not call that saved', async () => {
    const userAgent = 'Mozilla/5.0 (Linux; Android 16; Pixel 10 Build/BP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/575.1.0.55.73;IABMV/1;]'
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
    vi.stubGlobal('navigator', { userAgent, platform: 'Linux armv81' })
    expect(await saveFile('backup.json', '{}', 'application/json')).toBe('failed')
    expect(link.click).not.toHaveBeenCalled()
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { userAgent, platform: 'Linux armv81', canShare: () => true, share })
    expect(await saveFile('backup.json', '{}', 'application/json')).toBe('shared')
  })
})
describe('which files can be chosen', () => {
  const types = '.json,application/json', on = (userAgent: string, platform: string, maxTouchPoints = 0) => { vi.stubGlobal('navigator', { userAgent, platform, maxTouchPoints }); return fileTypes(types) }
  it('also takes the type every file has on an iPhone and an iPad, where a real backup would be grey', () => {
    expect(on('Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1', 'iPhone', 5)).toBe(`${types},application/octet-stream`)
    expect(on('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15', 'MacIntel', 5)).toBe(`${types},application/octet-stream`)
  })
  it('leaves every file open on Android and keeps the plain list on a computer', () => {
    expect(on('Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', 'Linux armv81', 5)).toBeUndefined()
    expect(on('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15', 'MacIntel')).toBe(types)
    expect(on('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', 'Win32')).toBe(types)
  })
})
