import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({
  app: 'ask' as 'ask' | 'file' | 'google', openSheet: vi.fn(), toast: vi.fn(), file: vi.fn(), link: vi.fn(), window: vi.fn(), full: false,
}))
vi.mock('../../../src/parts', () => ({ toast: mocks.toast }))
vi.mock('../../../src/lib/sheet', () => ({ openSheet: mocks.openSheet }))
vi.mock('../../../src/services/calendarOut', () => ({ calendarFile: mocks.file, googleLink: mocks.link }))
vi.mock('../../../src/state/store', () => ({
  getData: () => ({ settings: { calendarApp: mocks.app } }),
  commit: (change: (data: { settings: { calendarApp: string } }) => void) => {
    if (mocks.full) return { ok: false, why: 'full', message: 'Full' }
    const data = { settings: { calendarApp: mocks.app } }; change(data); mocks.app = data.settings.calendarApp as typeof mocks.app
    return { ok: true, value: undefined }
  },
}))
const item = { uid: 'window-1', title: 'A quiet hour', start: new Date('2027-01-07T23:00:00Z'), end: new Date('2027-01-08T00:00:00Z') }
beforeEach(() => { vi.clearAllMocks(); mocks.app = 'ask'; mocks.full = false; mocks.file.mockResolvedValue('downloaded'); mocks.link.mockReturnValue('https://calendar.google.com/'); vi.stubGlobal('window', { open: mocks.window }) })
afterEach(() => vi.unstubAllGlobals())
describe('add to a calendar from the tap itself', () => {
  it('asks once, remembers the app, and opens the pending item during the choice tap', async () => {
    const { addTo, chooseCalendar } = await import('../../../src/lib/addTo')
    addTo(item)
    expect(mocks.openSheet).toHaveBeenCalledWith('calendar-app'); expect(mocks.window).not.toHaveBeenCalled()
    chooseCalendar('google')
    expect(mocks.window).toHaveBeenCalledWith('https://calendar.google.com/', '_blank', 'noopener,noreferrer')
    expect(mocks.app).toBe('google')
    expect(mocks.toast.mock.calls[0][0]).toContain('Save the event there.')
    mocks.openSheet.mockClear(); addTo(item)
    expect(mocks.window).toHaveBeenCalledTimes(2); expect(mocks.openSheet).not.toHaveBeenCalled()
  })
  it('calls file sharing before returning and only says what the file proves', async () => {
    const { addTo } = await import('../../../src/lib/addTo')
    mocks.app = 'file'; addTo(item)
    expect(mocks.file).toHaveBeenCalledWith([item], 'guru-event')
    await Promise.resolve()
    expect(mocks.toast).toHaveBeenCalledWith('Calendar file ready. Open it to add the event.')
    mocks.toast.mockClear(); mocks.file.mockResolvedValue('cancelled'); addTo(item); await Promise.resolve()
    expect(mocks.toast).not.toHaveBeenCalled()
  })
  it('does not send a cancelled pending item or announce a save that failed', async () => {
    const { addTo, chooseCalendar, forgetCalendarItem } = await import('../../../src/lib/addTo')
    addTo(item); forgetCalendarItem(); chooseCalendar('google')
    expect(mocks.window).not.toHaveBeenCalled()
    mocks.app = 'ask'; addTo(item); mocks.full = true; chooseCalendar('file')
    expect(mocks.file).not.toHaveBeenCalled(); expect(mocks.toast).not.toHaveBeenCalled()
  })
})
