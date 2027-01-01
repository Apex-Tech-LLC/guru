import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saveFile } from '../../../src/lib/file'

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
    const phone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X)', platform: 'iPhone', standalone: true }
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
})
