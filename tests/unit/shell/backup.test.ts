import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const state = vi.hoisted(() => ({ data: { rev: 5, settings: {} as { backup?: { at: string; rev: number } } }, read: 'ok', commit: vi.fn(), toast: vi.fn() }))
vi.mock('../../../src/parts', () => ({ toast: state.toast }))
vi.mock('../../../src/state/store', () => ({
  exportJson: () => JSON.stringify({ data: state.data, drafts: [{ key: 'note', value: 'Keep these words' }] }),
  getStorage: () => ({ read: state.read }), rawData: () => '{original unread text',
  rememberOriginalSaved: vi.fn(),
  commit: (change: (draft: typeof state.data) => void) => { change(state.data); state.data.rev++; state.commit(); return { ok: true, value: undefined } },
}))
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2027-01-07T22:08:00Z'))
  state.data = { rev: 5, settings: {} }; state.read = 'ok'; state.commit.mockClear(); state.toast.mockClear()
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
    expect(share.mock.calls[0][0].files[0].name).toMatch(/^guru-original-/)
    expect(state.commit).not.toHaveBeenCalled()
  })
  it('says where the file went, and never calls unreadable data a backup', async () => {
    const { saveBackupAndSay } = await import('../../../src/lib/backup')
    const say = async (share: () => Promise<void>) => { vi.stubGlobal('navigator', { canShare: () => true, share }); await saveBackupAndSay(); return state.toast.mock.lastCall![0] }
    expect(await say(() => Promise.resolve())).toBe('Your backup is saved where you chose.')
    expect(await say(() => Promise.reject(new DOMException('Closed', 'AbortError')))).toBe('Nothing was saved.')
    vi.stubGlobal('document', { createElement: () => { throw new Error('No page') } })
    expect(await say(() => Promise.reject(new DOMException('No permission', 'NotAllowedError')))).toBe('Your backup could not be saved. Try again.')
    state.read = 'unreadable'
    expect(await say(() => Promise.resolve())).toBe('The file is saved where you chose.')
  })
  it('counts what changed since the last one in words', async () => {
    const { changesSince } = await import('../../../src/lib/backup')
    const since = (rev: number) => changesSince({ rev, settings: { backup: { at: '2027-01-03T12:00:00Z', rev: 5 } } } as never)
    expect([since(5), since(6), since(46)]).toEqual(['Nothing changed since then.', '1 change since then.', '41 changes since then.'])
  })
})

import { safeOriginal } from '../../../src/lib/backup'
describe('backups of files this version cannot read', () => {
  it('keeps future words and fields but omits credentials in known locations', () => {
    const data = {version:99, profile:{name:'Sam'}, settings:{ai:{key:'private-key'},serverToken:'private-token',future:true}, unknown:{text:'Keep every word'}}
    for (const value of [data, {app:'guru', data}]) {
      const text = safeOriginal(JSON.stringify(value))
      expect(text).not.toContain('private-key'); expect(text).not.toContain('private-token')
      expect(text).toContain('Keep every word'); expect(text).toContain('future')
    }
    const raw = '{"version":99,"text":"untouched"}'
    expect(safeOriginal(raw)).toBe(raw)
  })
  it('hands out every byte of a damaged file untouched', () => {
    const text = '{"version":2,"settings":{"ai":{"key":"keep these bytes'
    expect(safeOriginal(text)).toBe(text)
    expect(safeOriginal('not json\n at all')).toBe('not json\n at all')
  })
})
