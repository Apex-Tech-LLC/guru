// Me cards that only exist while signed in to a live GURU server: the private
// calendar feed and phone alerts. Offline mode never renders them.
import { useEffect, useState } from 'react'
import { Icon } from '../components/Icons'
import { Card, toast } from '../components/ui'
import type { AppData } from '../types'
import { signedInRemote, type CalendarFeed } from '../services/apiAdapter'
import { disablePush, enablePush, pushSupported, thisDeviceSubscription } from '../services/push'

export function LiveServerCards({ data }: { data: AppData }) {
  if (!signedInRemote(data.settings)) return null
  return (
    <>
      <CalendarFeedCard data={data} />
      <PhoneAlertsCard data={data} />
    </>
  )
}

function CalendarFeedCard({ data }: { data: AppData }) {
  const api = signedInRemote(data.settings)!
  const [feed, setFeed] = useState<CalendarFeed | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  async function run(enable: boolean, rotate?: boolean) {
    setBusy(true)
    setMsg('')
    const r = await api.setCalendarFeed(enable, rotate)
    setBusy(false)
    if (!r.ok) return setMsg(r.error.message)
    // The link is only ever held in this card. It is never saved on the device.
    setFeed(r.data)
    if (!r.data.enabled) setMsg('Calendar feed is off. The old link no longer works.')
    else if (!r.data.feed_url) setMsg('Your feed is on. Its link was shown once, when it was made. Tap New link for a fresh one.')
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      toast('Link copied.')
    } catch {
      toast('Could not copy. Press and hold the link to copy it.')
    }
  }

  return (
    <Card title="Private calendar feed" sub={feed?.enabled ? 'On' : 'Your timing in any calendar app'}>
      <p className="small">A private link your calendar app can follow, so your best and careful windows show up on their own. Anyone with the link can see them, so keep it to yourself.</p>
      {feed?.enabled && feed.feed_url && (
        <div className="field mt12">
          <label htmlFor="feed-url">Your link (shown once)</label>
          <input id="feed-url" className="input" readOnly value={feed.feed_url} onFocus={(e) => e.currentTarget.select()} />
          <div className="hint">Copy it now and paste it into your calendar app as a new calendar by link. GURU will not show it again.</div>
          <button type="button" className="btn btn-sm mt8" onClick={() => void copy(feed.feed_url!)}>
            <Icon.copy />
            Copy link
          </button>
        </div>
      )}
      <div className="btnrow mt12">
        {!feed?.enabled && (
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => void run(true)}>
            <Icon.calendar />
            Turn on
          </button>
        )}
        {feed?.enabled && (
          <>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => void run(true, true)}>
              <Icon.refresh />
              New link
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => void run(false)}>
              Turn off
            </button>
          </>
        )}
      </div>
      {feed?.enabled && <p className="meta mt8">New link stops the old one working.</p>}
      {msg && (
        <p className="small mt8" role="status">
          {msg}
        </p>
      )}
    </Card>
  )
}

function PhoneAlertsCard({ data }: { data: AppData }) {
  const api = signedInRemote(data.settings)!
  const supported = pushSupported()
  const [here, setHere] = useState(false)
  const [devices, setDevices] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!supported) return
    let live = true
    void thisDeviceSubscription().then((s) => live && setHere(Boolean(s)))
    void api.pushStatus().then((r) => live && r.ok && setDevices(r.data.devices))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported, data.settings.serverUrl, data.settings.serverToken])

  if (!supported)
    return (
      <Card title="Phone alerts" sub="Not available in this browser">
        <p className="small">This browser cannot show alerts from GURU. On iPhone, add GURU to your Home Screen first, then open it from there. Everything else works the same.</p>
      </Card>
    )

  async function turnOn() {
    setBusy(true)
    setMsg('')
    const r = await enablePush(api)
    setBusy(false)
    if (r.ok) {
      setHere(true)
      setDevices(r.data.devices)
      setMsg('Alerts are on for this device.')
    } else setMsg(r.message)
  }

  async function turnOff() {
    setBusy(true)
    setMsg('')
    const r = await disablePush(api)
    setBusy(false)
    if (r.ok) {
      setHere(false)
      setDevices(r.data.devices)
      setMsg('Alerts are off for this device.')
    } else setMsg(r.message)
  }

  async function test() {
    setBusy(true)
    setMsg('')
    const r = await api.pushTest()
    setBusy(false)
    if (!r.ok) return setMsg(r.error.message)
    const { sent = 0, failed = 0 } = r.data
    setMsg(sent > 0 ? `Test alert sent to ${sent} ${sent === 1 ? 'device' : 'devices'}.${failed ? ` ${failed} could not be reached.` : ''}` : 'No test alert went out. Turn alerts on for a device first.')
  }

  return (
    <Card title="Phone alerts" sub={here ? 'On for this device' : 'Off on this device'}>
      <p className="small">Get a short alert when GURU has something for you, even when the app is closed.</p>
      {devices !== null && <p className="meta mt8">{devices === 1 ? '1 device' : `${devices} devices`} getting alerts.</p>}
      <div className="btnrow mt12">
        {!here ? (
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => void turnOn()}>
            <Icon.bell />
            Turn on
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => void test()}>
              Send test alert
            </button>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => void turnOff()}>
              Turn off on this device
            </button>
          </>
        )}
      </div>
      {msg && (
        <p className="small mt8" role="status">
          {msg}
        </p>
      )}
    </Card>
  )
}
