import { useRef, useState } from 'react'
import { EmailCodeForm } from '../components/EmailCodeForm'
import { Icon } from '../components/Icons'
import { LunarConverter } from '../components/LunarConverter'
import { PlaceField } from '../components/PlaceField'
import { Screen } from '../components/Screen'
import { Wheel } from '../components/Wheel'
import { Badge, Card, FactRow, Seg, Sheet, Switch, toast } from '../components/ui'
import type { AppData, BirthData, Place, ReadingStyle, Tier, Tradition } from '../types'
import { BODY_PLAIN, formatDegree, point, signOf } from '../engine/astro'
import { addDays, formatOffset, fullDate, isoDate, startOfDay } from '../engine/dates'
import { baZi, ELEMENT_VI, MAIN_STARS_PLAIN, relocate, tuVi } from '../engine/eastern'
import { buildIcs, downloadIcs, type IcsEvent } from '../engine/ics'
import { herePlace, myChart } from '../engine/profile'
import { dayWindows, readDay } from '../engine/timing'
import { DEFAULT_MODELS } from '../services/aiProvider'
import { RemoteAdapter, isValidServerUrl, signedInRemote } from '../services/apiAdapter'
import { disablePush } from '../services/push'
import { promptInstall, useInstall } from '../pwa/install'
import { pwaState, useOnline } from '../pwa/PwaBanners'
import { LiveServerCards } from './LiveServerCards'
import { clearSample, hasSample, loadSample, updateProfile, updateSettings } from '../state/actions'
import { exportJson, importJson, replaceData, setTheme, signOut, useApp, useTheme } from '../state/store'

export function Me() {
  const data = useApp()
  const chart = myChart(data.profile)
  const b = data.profile.birth
  return (
    <Screen title="Me">
      <div className="page">
        <div className="mt16">
          <h2 className="h1">{data.profile.name || 'You'}</h2>
          <p className="meta mt8">Everything here stays on this device unless you connect a GURU server.</p>
        </div>
        <div className="cols">
          <div className="stack-l mt24">
            <BirthProfile data={data} />
            {chart && b && <ChartCard data={data} />}
            <Card title="Lunar ↔ Western" sub="For Vietnamese and Chinese lunar birth dates">
              <LunarConverter
                onUse={(iso, off) => {
                  const birth: BirthData = { ...(b ?? { dateTier: 'verified', timeTier: 'not_public', placeTier: 'not_public' }), date: iso, dateTier: 'verified' }
                  if (off) {
                    birth.utcOffset = off
                    birth.utcOffsetManual = true
                  }
                  updateProfile({ birth, sampleBirth: false })
                  toast('Birth date updated.')
                }}
              />
            </Card>
          </div>
          <div className="stack-l mt24">
            <SettingsCard data={data} />
            <Downloads data={data} />
            <AiCard data={data} />
            <ServerCard data={data} />
            <LiveServerCards data={data} />
            <AppCard data={data} />
          </div>
        </div>
        <div style={{ height: 24 }} />
      </div>
    </Screen>
  )
}

const OFFSETS = [-10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 5.5, 6, 7, 8, 9, 10, 11, 12]

function BirthProfile({ data }: { data: AppData }) {
  const p = data.profile
  const b = p.birth
  const [finder, setFinder] = useState(false)
  const set = (patch: Partial<BirthData>) => {
    const base: BirthData = b ?? { date: '', dateTier: 'verified', timeTier: 'not_public', placeTier: 'not_public' }
    updateProfile({ birth: { ...(p.birth ? {} : { dateTier: base.dateTier, timeTier: base.timeTier, placeTier: base.placeTier }), ...patch }, sampleBirth: false })
  }
  const chart = myChart(p)
  return (
    <Card title="Birth profile" sub={p.sampleBirth ? 'Showing the sample birthday. Change it to yours.' : 'The facts GURU reads from'}>
      <div className="field">
        <label htmlFor="me-name">Name</label>
        <input id="me-name" className="input" value={p.name} onChange={(e) => updateProfile({ name: e.target.value })} autoComplete="given-name" />
      </div>
      <div className="field">
        <label htmlFor="me-date">Birth date</label>
        <input
          id="me-date"
          className="input"
          type="date"
          value={b?.date ?? ''}
          max={isoDate(new Date())}
          onChange={(e) => e.target.value && set({ date: e.target.value, dateTier: 'verified' })}
        />
      </div>
      <div className="field">
        <label htmlFor="me-time">Birth time (optional)</label>
        <input
          id="me-time"
          className="input"
          type="time"
          value={b?.time ?? ''}
          disabled={!b?.date}
          onChange={(e) => set({ time: e.target.value || undefined, timeTier: e.target.value ? (b?.timeTier === 'not_public' ? 'verified' : b?.timeTier ?? 'verified') : 'not_public', timeWindow: undefined })}
        />
        {b?.time && (
          <select
            className="select input mt8"
            aria-label="How sure is the time?"
            value={b.timeTier}
            onChange={(e) => set({ timeTier: e.target.value as Tier })}
          >
            <option value="verified">From a birth record</option>
            <option value="estimated">From memory or family</option>
          </select>
        )}
        {!b?.time && (
          <div className="hint">
            Rising sign: <strong>Needs your birth time</strong>.
          </div>
        )}
        <button type="button" className="btn btn-outline btn-sm mt8" onClick={() => setFinder(true)} disabled={!b?.date}>
          Find My Chart
        </button>
      </div>
      <PlaceField label="Birth city" value={b?.place} onChange={(pl) => set({ place: pl, placeTier: pl ? 'verified' : 'not_public', utcOffsetManual: false, utcOffset: undefined })} />
      <PlaceField
        label="Where you live now"
        value={p.currentPlace}
        onChange={(pl) => updateProfile({ currentPlace: pl })}
        hint="Used for local hours. Your birth city stays the same."
      />
      {b?.date && (
        <div className="field">
          <label htmlFor="me-off">Clock at birth</label>
          <select
            id="me-off"
            className="select input"
            value={b.utcOffsetManual && b.utcOffset !== undefined ? String(b.utcOffset) : 'auto'}
            onChange={(e) => (e.target.value === 'auto' ? set({ utcOffsetManual: false, utcOffset: undefined }) : set({ utcOffsetManual: true, utcOffset: Number(e.target.value) }))}
          >
            <option value="auto">Work it out from the city{chart ? ` (${formatOffset(chart.utcOffset)})` : ''}</option>
            {OFFSETS.map((o) => (
              <option key={o} value={o}>
                {formatOffset(o)}
              </option>
            ))}
          </select>
          <div className="hint">Born in the South of Vietnam from 1960 to mid-1975? The record is usually UTC+8.</div>
        </div>
      )}
      <div className="field">
        <label htmlFor="me-gender">Gender (optional)</label>
        <select id="me-gender" className="select input" value={p.gender ?? ''} onChange={(e) => updateProfile({ gender: (e.target.value || undefined) as 'female' | 'male' | undefined })}>
          <option value="">Prefer not to say</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
        </select>
        <div className="hint">Only some Eastern readings use it.</div>
      </div>
      {finder && <FindMyChart onClose={() => setFinder(false)} onPick={(t, w) => set({ time: t, timeTier: 'estimated', timeWindow: w })} />}
    </Card>
  )
}

const WINDOWS: { label: string; from: string; to: string; mid: string }[] = [
  { label: 'Early morning (4:00 to 8:00)', from: '04:00', to: '08:00', mid: '06:00' },
  { label: 'Morning (8:00 to 12:00)', from: '08:00', to: '12:00', mid: '10:00' },
  { label: 'Afternoon (12:00 to 17:00)', from: '12:00', to: '17:00', mid: '14:30' },
  { label: 'Evening (17:00 to 21:00)', from: '17:00', to: '21:00', mid: '19:00' },
  { label: 'Night (21:00 to 4:00)', from: '21:00', to: '04:00', mid: '00:30' },
]

function FindMyChart({ onClose, onPick }: { onClose: () => void; onPick: (time: string, w: { from: string; to: string }) => void }) {
  return (
    <Sheet title="Find My Chart" onClose={onClose}>
      <p className="small">Your birth time sets your rising sign and houses. Places to look:</p>
      <ul className="small">
        <li className="fact">The long-form birth certificate, or the hospital record</li>
        <li className="fact">A parent, grandparent or older sibling</li>
        <li className="fact">A baby book, family Bible, or an old horoscope a relative had made</li>
        <li className="fact">For Vietnamese records: the hour may be written as a lunar hour such as giờ Tý. Ask GURU in Chat to convert it.</li>
      </ul>
      <div className="sep" />
      <p className="small">Only know roughly? Pick the part of the day. GURU marks the time Estimated.</p>
      <div className="opts">
        {WINDOWS.map((w) => (
          <button
            key={w.label}
            type="button"
            className="btn btn-outline"
            onClick={() => {
              onPick(w.mid, { from: w.from, to: w.to })
              onClose()
              toast('Time saved as Estimated.')
            }}
          >
            {w.label}
          </button>
        ))}
      </div>
    </Sheet>
  )
}

function ChartCard({ data }: { data: AppData }) {
  const chart = myChart(data.profile)!
  const b = data.profile.birth!
  const [tab, setTab] = useState<'western' | 'tuvi' | 'bazi' | 'relocation'>(
    data.settings.tradition === 'tuvi' ? 'tuvi' : data.settings.tradition === 'bazi' ? 'bazi' : 'western',
  )
  const sun = point(chart, 'Sun')!
  const moon = point(chart, 'Moon')!
  const asc = point(chart, 'Ascendant')
  return (
    <Card title="Your chart" sub={`${fullDate(b.date)}${b.time ? ` · ${b.time}` : ''}${b.place ? ` · ${b.place.name}` : ''}`}>
      <FactRow fact={{ label: 'Sun', value: signOf(sun.lon).name, tier: sun.tier }} />
      <FactRow fact={{ label: 'Moon', value: signOf(moon.lon).name, tier: moon.tier }} />
      <FactRow fact={asc ? { label: 'Rising sign', value: signOf(asc.lon).name, tier: asc.tier } : { label: 'Rising sign', value: 'Needs your birth time', tier: 'not_public' }} />
      <div className="mt16">
        <Seg
          label="Reading"
          small
          value={tab}
          onChange={setTab}
          options={[
            { value: 'western', label: 'Western' },
            { value: 'tuvi', label: 'Tử Vi' },
            { value: 'bazi', label: 'BaZi' },
            { value: 'relocation', label: 'Relocation' },
          ]}
        />
      </div>
      <div className="mt16">
        {tab === 'western' && <WesternTab data={data} />}
        {tab === 'tuvi' && <TuViTab data={data} />}
        {tab === 'bazi' && <BaZiTab data={data} />}
        {tab === 'relocation' && <RelocationTab data={data} />}
      </div>
    </Card>
  )
}

function WesternTab({ data }: { data: AppData }) {
  const chart = myChart(data.profile)!
  return (
    <>
      <Wheel chart={chart} label="Your birth chart" />
      {!chart.hasTime && <p className="meta mt8">No birth time, so the wheel has no houses and starts at 0° Aries.</p>}
      <div className="tbl-wrap mt12">
        <table className="tbl">
          <thead>
            <tr>
              <th scope="col">Planet</th>
              <th scope="col">Sign</th>
              <th scope="col">Degree</th>
              {chart.hasTime && <th scope="col">House</th>}
              <th scope="col">How sure</th>
            </tr>
          </thead>
          <tbody>
            {chart.points.map((p) => (
              <tr key={p.name}>
                <td>
                  {p.name}
                  {p.retro ? ' (backward)' : ''}
                  {data.settings.readingStyle === 'plain' && BODY_PLAIN[p.name] && <div className="meta">{BODY_PLAIN[p.name]}</div>}
                </td>
                <td>{signOf(p.lon).name}</td>
                <td className="num">{formatDegree(p.lon)}</td>
                {chart.hasTime && <td className="num">{p.house ?? '–'}</td>}
                <td>
                  <Badge tier={p.tier} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function TuViTab({ data }: { data: AppData }) {
  const b = data.profile.birth!
  const t = tuVi(b.date, b.time)
  if (!t)
    return (
      <div className="alert">
        <div className="at">Needs your birth time</div>
        <p>Tử Vi is built on the hour of birth. Add your time above, or use Find My Chart.</p>
      </div>
    )
  return (
    <>
      <div className="rowflex between wrap">
        <div>
          <div className="h3">
            {t.yearName} · {t.animal}
          </div>
          <div className="meta mt8">
            Lunar: day {t.lunar.day}, month {t.lunar.month}
            {t.lunar.leap ? ' (leap)' : ''} · {t.cuc} · {t.napAm}
          </div>
        </div>
        <Badge tier={t.tier} />
      </div>
      <p className="small mt12">{t.note}</p>
      {t.menhStars.length > 0 && (
        <p className="small mt8">
          <strong>Main stars in your Mệnh palace:</strong> {t.menhStars.map((s) => `${s}${MAIN_STARS_PLAIN[s] ? ` (${MAIN_STARS_PLAIN[s]})` : ''}`).join(', ')}
        </p>
      )}
      <div className="palaces mt12">
        {t.palaces.map((p) => (
          <div key={p.branch} className={p.palace === 'Mệnh' ? 'menh' : undefined}>
            <div className="meta">
              {p.stemName} {p.branchName}
              {p.isThan ? ' · Thân' : ''}
            </div>
            <div className="h3 mt8">{p.palace}</div>
            <div className="meta">{p.plain}</div>
            {p.stars.length > 0 && <div className="small mt8">{p.stars.join(', ')}</div>}
          </div>
        ))}
      </div>
    </>
  )
}

function BaZiTab({ data }: { data: AppData }) {
  const chart = myChart(data.profile)!
  const b = data.profile.birth!
  const z = baZi(b.date, b.time, chart.utcOffset)
  return (
    <>
      <div className="pillars" style={{ gridTemplateColumns: `repeat(${z.pillars.length}, minmax(0,1fr))` }}>
        {z.pillars.map((p) => (
          <div key={p.label}>
            <div className="meta">{p.label}</div>
            <div className="h3 mt8">{p.name}</div>
            <div className="meta">
              {p.element} · {ELEMENT_VI[p.element]}
            </div>
            <div className="mt8">
              <Badge tier={p.tier} />
            </div>
          </div>
        ))}
      </div>
      {!b.time && <p className="meta mt8">The hour pillar needs your birth time.</p>}
      <FactRow fact={{ label: 'Day master', value: `${z.dayMaster} (${ELEMENT_VI[z.dayMaster]})`, tier: 'estimated' }} />
      <FactRow fact={{ label: 'Strongest element', value: z.strongest, tier: 'estimated' }} />
      <FactRow fact={{ label: 'Weakest element', value: z.weakest, tier: 'estimated' }} />
      <p className="small mt12">{z.note}</p>
    </>
  )
}

function RelocationTab({ data }: { data: AppData }) {
  const chart = myChart(data.profile)!
  const [place, setPlace] = useState<Place | undefined>(data.profile.currentPlace)
  if (!chart.hasTime)
    return (
      <div className="alert">
        <div className="at">Needs your birth time</div>
        <p>Relocation moves your rising sign to a new city, so it needs the hour you were born.</p>
      </div>
    )
  const r = place ? relocate(chart.jd, place) : null
  return (
    <>
      <PlaceField label="A city to try" value={place} onChange={setPlace} />
      {r ? (
        <>
          <FactRow fact={{ label: `Rising sign in ${r.place}`, value: r.ascSign, tier: point(chart, 'Ascendant')!.tier }} />
          <FactRow fact={{ label: `Midheaven in ${r.place}`, value: r.mcSign, tier: point(chart, 'Ascendant')!.tier }} />
          <p className="small mt12">{r.text}</p>
        </>
      ) : (
        <p className="small">Pick a city to see how you would come across there.</p>
      )}
    </>
  )
}

function SettingsCard({ data }: { data: AppData }) {
  const theme = useTheme()
  return (
    <Card title="Settings">
      <div className="field">
        <span className="label">Reading style</span>
        <Seg<ReadingStyle>
          label="Reading style"
          value={data.settings.readingStyle}
          onChange={(v) => updateSettings({ readingStyle: v })}
          options={[
            { value: 'plain', label: 'Plain words' },
            { value: 'astro', label: 'With astrology terms' },
          ]}
        />
      </div>
      <div className="field">
        <label htmlFor="trad">Tradition</label>
        <select id="trad" className="select input" value={data.settings.tradition} onChange={(e) => updateSettings({ tradition: e.target.value as Tradition })}>
          <option value="western">Western astrology</option>
          <option value="tuvi">Tử Vi (Vietnamese)</option>
          <option value="bazi">BaZi (Chinese four pillars)</option>
          <option value="combined">All of them together</option>
        </select>
      </div>
      <Switch label="Dark mode" sub="Light is the default" checked={theme === 'dark'} onChange={(v) => setTheme(v ? 'dark' : 'light')} />
    </Card>
  )
}

function Downloads({ data }: { data: AppData }) {
  const chart = myChart(data.profile)
  const file = useRef<HTMLInputElement>(null)

  function cosmic() {
    if (!chart) return toast('Add your birth date first.')
    const place = herePlace(data.profile)
    const events: IcsEvent[] = []
    for (let i = 0; i < 30; i++) {
      const d = addDays(startOfDay(new Date()), i)
      const day = readDay(chart, d)
      const w = dayWindows(chart, d, place, data.settings.readingStyle)
      if (w.best) events.push({ uid: `best-${isoDate(d)}`, start: new Date(w.best.start), end: new Date(w.best.end), title: `Best window${day.quality === 'strong' ? ' · strong day' : ''}`, description: w.best.why })
      if (w.careful) events.push({ uid: `careful-${isoDate(d)}`, start: new Date(w.careful.start), end: new Date(w.careful.end), title: 'Careful window', description: w.careful.why })
    }
    downloadIcs('guru-cosmic-timing-30-days', buildIcs(events))
    toast('Calendar file saved. Open it to add Guru Cosmic Timing.')
  }

  function exportFile() {
    const blob = new Blob([exportJson()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `guru-export-${isoDate(new Date())}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    toast('Export saved. AI keys are never included.')
  }

  async function importFile(f: File) {
    try {
      const d = importJson(await f.text())
      replaceData(d)
      toast('Import done.')
    } catch (e) {
      toast((e as Error).message || 'That file could not be read.')
    }
  }

  return (
    <Card title="Downloads" sub="Files you can keep">
      <div className="stack">
        <button type="button" className="btn btn-block" onClick={cosmic}>
          <Icon.calendar />
          Guru Cosmic Timing, next 30 days
        </button>
        <p className="meta">Best and careful windows for each day. Events show as free, so they never block a meeting.</p>
        <button type="button" className="btn btn-outline btn-block" onClick={exportFile}>
          <Icon.download />
          Export my data
        </button>
        <button type="button" className="btn btn-outline btn-block" onClick={() => file.current?.click()}>
          Import a GURU export
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="sr"
          aria-label="GURU export file"
          tabIndex={-1}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void importFile(f)
            e.target.value = ''
          }}
        />
      </div>
    </Card>
  )
}

function AiCard({ data }: { data: AppData }) {
  const ai = data.settings.ai
  const [kind, setKind] = useState<'gemini' | 'openai'>(ai?.kind ?? 'gemini')
  const [key, setKey] = useState(ai?.key ?? '')
  const [model, setModel] = useState(ai?.model ?? DEFAULT_MODELS[ai?.kind ?? 'gemini'])
  const [baseUrl, setBaseUrl] = useState(ai?.baseUrl ?? 'https://api.openai.com/v1')
  return (
    <Card title="AI for Chat (optional)" sub={ai?.key ? 'Your own key is in use' : 'Chat uses the offline coach'}>
      <p className="small">Bring your own key. It stays in this browser, is sent only to the provider you pick, and is never exported.</p>
      <div className="field mt12">
        <label htmlFor="ai-kind">Provider</label>
        <select
          id="ai-kind"
          className="select input"
          value={kind}
          onChange={(e) => {
            const k = e.target.value as 'gemini' | 'openai'
            setKind(k)
            setModel(DEFAULT_MODELS[k])
          }}
        >
          <option value="gemini">Google Gemini</option>
          <option value="openai">OpenAI or a compatible server</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="ai-key">API key</label>
        <input id="ai-key" className="input" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value.trim())} />
      </div>
      <div className="field">
        <label htmlFor="ai-model">Model</label>
        <input id="ai-model" className="input" value={model} onChange={(e) => setModel(e.target.value.trim())} />
      </div>
      {kind === 'openai' && (
        <div className="field">
          <label htmlFor="ai-base">Server address</label>
          <input id="ai-base" className="input" type="url" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value.trim())} />
        </div>
      )}
      <div className="btnrow">
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            if (!key) return toast('Paste a key first.')
            if (kind === 'openai' && !isValidServerUrl(baseUrl)) return toast('The server address must start with https://')
            updateSettings({ ai: { kind, key, model: model || DEFAULT_MODELS[kind], baseUrl: kind === 'openai' ? baseUrl : undefined } })
            toast('AI key saved on this device.')
          }}
        >
          <Icon.key />
          Save key
        </button>
        {ai?.key && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              updateSettings({ ai: undefined })
              setKey('')
              toast('AI key removed.')
            }}
          >
            Remove key
          </button>
        )}
      </div>
    </Card>
  )
}

function ServerCard({ data }: { data: AppData }) {
  const [url, setUrl] = useState(data.settings.serverUrl ?? '')
  const [msg, setMsg] = useState('')
  const { serverUrl, serverToken } = data.settings
  return (
    <Card
      title="Live GURU server (optional)"
      sub={serverUrl ? (serverToken ? 'Connected and signed in' : 'Address saved. Sign in to finish.') : 'Not connected. GURU runs fully on this device.'}
    >
      <div className="field">
        <label htmlFor="srv">Server address</label>
        <input id="srv" className="input" type="url" inputMode="url" placeholder="https://your-guru.example" value={url} onChange={(e) => setUrl(e.target.value.trim())} />
      </div>
      <div className="btnrow">
        <button
          type="button"
          className="btn btn-sm"
          onClick={async () => {
            if (!isValidServerUrl(url)) return setMsg('The address must start with https://')
            setMsg('Checking…')
            const r = await new RemoteAdapter(url, serverToken).me()
            // Signed out, the server answers "not signed in", which still proves it is there.
            if (r.ok || (r.error.code === 'unauthorized' && !serverToken)) {
              updateSettings({ serverUrl: url })
              setMsg(serverToken ? 'Connected.' : 'Server found. Sign in with your email below.')
            } else setMsg(r.error.message)
          }}
        >
          Test and save
        </button>
        {serverUrl && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              updateSettings({ serverUrl: undefined, serverToken: undefined })
              setUrl('')
              setMsg('Disconnected.')
            }}
          >
            Disconnect
          </button>
        )}
      </div>
      {serverUrl && !serverToken && (
        <div className="mt16">
          <EmailCodeForm
            url={serverUrl}
            onSignedIn={(token) => {
              updateSettings({ serverToken: token })
              setMsg('Signed in to your GURU server.')
            }}
          />
        </div>
      )}
      {serverUrl && serverToken && (
        <div className="mt12">
          <button
            type="button"
            className="btn btn-outline btn-block"
            onClick={async () => {
              // Stop phone alerts for this device first, so the server does not keep sending to it.
              const api = signedInRemote(data.settings)
              if (api) await disablePush(api).catch(() => undefined)
              updateSettings({ serverToken: undefined })
              setMsg('Signed out of the live server. GURU still works on this device.')
            }}
          >
            Sign out of live server
          </button>
        </div>
      )}
      {msg && (
        <p className="small mt8" role="status">
          {msg}
        </p>
      )}
    </Card>
  )
}

function AppCard({ data }: { data: AppData }) {
  const install = useInstall()
  const online = useOnline()
  const sample = hasSample(data)
  const [, force] = useState(0)
  return (
    <Card title="App">
      <div className="fact">
        <div>
          <div className="k">Install</div>
          <div className="v">
            {install === 'installed'
              ? 'Installed on this device'
              : install === 'available'
                ? 'Ready to install'
                : 'Use your browser’s Share or menu, then “Add to Home Screen”'}
          </div>
        </div>
        {install === 'available' && (
          <button type="button" className="btn btn-sm" onClick={() => void promptInstall()}>
            Install
          </button>
        )}
      </div>
      <div className="fact">
        <div>
          <div className="k">Version</div>
          <div className="v">
            {pwaState.needRefresh ? 'A new version is ready' : pwaState.offlineReady || pwaState.registered ? 'Up to date, works offline' : online ? 'Up to date' : 'Offline'}
          </div>
          <div className="meta num">
            Build {__BUILD_ID__} · {__BUILD_DATE__}
          </div>
        </div>
        {pwaState.needRefresh && pwaState.update ? (
          <button type="button" className="btn btn-sm" onClick={() => pwaState.update?.()}>
            <Icon.refresh />
            Reload
          </button>
        ) : (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => force((n) => n + 1)} aria-label="Check the version again">
            <Icon.refresh />
          </button>
        )}
      </div>
      <div className="stack mt12">
        {sample ? (
          <button
            type="button"
            className="btn btn-outline btn-block"
            onClick={() => {
              clearSample()
              toast('Sample people and meetings cleared.')
            }}
          >
            Clear the sample circle
          </button>
        ) : (
          <button type="button" className="btn btn-outline btn-block" onClick={loadSample}>
            Load the sample circle
          </button>
        )}
        <button
          type="button"
          className="btn btn-outline btn-block"
          onClick={() => {
            if (!confirm('Sign out and remove everything GURU saved in this browser? Export first if you want to keep it.')) return
            signOut()
            location.replace('#/signin')
          }}
        >
          Sign Out
        </button>
      </div>
    </Card>
  )
}
