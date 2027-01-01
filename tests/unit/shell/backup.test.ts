import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const state = vi.hoisted(() => ({ data: { rev: 5, settings: {} as { backup?: { at: string; rev: number } } }, read: 'ok', commit: vi.fn() }))
vi.mock('../../../src/state/store', () => ({
  exportJson: () => JSON.stringify({ data: state.data, drafts: [{ key: 'note', value: 'Keep these words' }] }),
  getStorage: () => ({ read: state.read }), rawData: () => '{original unread text',
  commit: (change: (draft: typeof state.data) => void) => { change(state.data); state.data.rev++; state.commit(); return { ok: true, value: undefined } },
}))
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2027-01-07T22:08:00Z'))
  state.data = { rev: 5, settings: {} }; state.read = 'ok'; state.commit.mockClear()
})
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks() })
describe('a backup that was actually saved', () => {
  it('shares the actual data and drafts before recording the revision of that write', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { canShare: () => true, share })
    const { saveBackup } = await import('../../../src/lib/backup')
    expect(await saveBackup()).toBe('shared')
    const file = share.mock.calls[0][0].files[0] as File
    expect(file.name).toMatch(/^guru-backup-2027-01-0[78]\.json$/)
    expect(await file.text()).toContain('Keep these words')
    expect(state.data.settings.backup?.rev).toBe(state.data.rev)
    expect(state.data.rev - state.data.settings.backup!.rev).toBe(0)
  })
  it('records a downloaded backup after a failed share, but not a cancellation or failed download', async () => {
    const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() }
    vi.stubGlobal('navigator', { canShare: () => true, share: () => Promise.reject(new DOMException('No permission', 'NotAllowedError')) })
    vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup'); vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const { saveBackup } = await import('../../../src/lib/backup')
    expect(await saveBackup()).toBe('downloaded'); expect(link.click).toHaveBeenCalledOnce()
    expect(state.data.settings.backup?.rev).toBe(state.data.rev)
    state.commit.mockClear()
    vi.stubGlobal('navigator', { canShare: () => true, share: () => Promise.reject(new DOMException('Closed', 'AbortError')) })
    expect(await saveBackup()).toBe('cancelled'); expect(state.commit).not.toHaveBeenCalled()
    vi.stubGlobal('navigator', {})
    link.click.mockImplementation(() => { throw new Error('Download failed') })
    expect(await saveBackup()).toBe('failed'); expect(state.commit).not.toHaveBeenCalled()
  })
  it('saves the untouched original when data cannot be read, without changing it', async () => {
    state.read = 'unreadable'
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { canShare: () => true, share })
    const { saveBackup } = await import('../../../src/lib/backup')
    expect(await saveBackup()).toBe('shared')
    expect(await share.mock.calls[0][0].files[0].text()).toBe('{original unread text')
    expect(state.commit).not.toHaveBeenCalled()
  })
})
