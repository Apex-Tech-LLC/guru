import { useLayoutEffect, useRef, useState } from 'react'
import type { Place } from '../types'
import { loadCities, placesInZone, searchPlaces, PLACES } from '../engine/places'
import { Group, Field, Form, TextInput, Select } from './fields'
import { Chip } from './choices'
import { Button, IconButton, LinkButton } from './buttons'
import { Icon } from './icons'
import { Search } from './search'

export function PlaceField({
  label,
  value,
  onChange,
  zone,
}: {
  label: string
  value: Place | null
  onChange(value: Place | null): void
  zone?: string
}) {
  const [query, setQuery] = useState(''),
    [manual, setManual] = useState(false),
    [version, refresh] = useState(0),
    [position, setPosition] = useState({
      name: '',
      lat: '',
      lon: '',
      tz: zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    })
  const box = useRef<HTMLDivElement>(null),
    changed = useRef(false)
  useLayoutEffect(() => {
    if (changed.current) {
      box.current?.querySelector<HTMLElement>('button,input')?.focus()
      changed.current = false
    }
  }, [value, manual])
  const choose = (place: Place | null) => {
    changed.current = true
    onChange(place)
    setQuery('')
    setManual(false)
  }
  const found = searchPlaces(query),
    suggestions = zone ? placesInZone(zone, 3) : []
  const chosenSub = value
    ? (searchPlaces(value.name, 1)[0]?.sub ?? value.name.split(',').slice(1).join(',').trim())
    : ''
  const nearest = (lat: string, lon: string) => {
    const a = Number(lat),
      b = Number(lon)
    if (!Number.isFinite(a) || !Number.isFinite(b)) return
    const p = PLACES.reduce((best, p) =>
      (p.lat - a) ** 2 + (p.lon - b) ** 2 < (best.lat - a) ** 2 + (best.lon - b) ** 2 ? p : best,
    )
    setPosition((prev) => ({ ...prev, tz: p.tz ?? prev.tz }))
  }
  return (
    <div ref={box} data-loaded={version}>
      <Group label={label}>
        {value ? (
          <div className="g-place">
            <Icon name="pin" />
            <span className="g-row-t">
              <b>{value.name.split(',')[0]}</b>
              <span>{chosenSub}</span>
            </span>
            <IconButton icon="edit" label="Change the city" onClick={() => choose(null)} />
          </div>
        ) : manual ? (
          <Form>
            <Field label="Name">
              <TextInput
                value={position.name}
                onChange={(e) => setPosition({ ...position, name: e.target.value })}
              />
            </Field>
            <div>
              <div className="g-two">
                <Field label="Latitude">
                  <TextInput
                    inputMode="decimal"
                    value={position.lat}
                    onChange={(e) => setPosition({ ...position, lat: e.target.value })}
                    onBlur={() => nearest(position.lat, position.lon)}
                  />
                </Field>
                <Field label="Longitude">
                  <TextInput
                    inputMode="decimal"
                    value={position.lon}
                    onChange={(e) => setPosition({ ...position, lon: e.target.value })}
                    onBlur={() => nearest(position.lat, position.lon)}
                  />
                </Field>
              </div>
              <p className="g-hint">
                Press and hold on the place in a map app. It shows both numbers.
              </p>
            </div>
            <Field label="Time zone">
              <Select
                value={position.tz}
                onChange={(e) => setPosition({ ...position, tz: e.target.value })}
              >
                {[...new Set([position.tz, ...PLACES.map((p) => p.tz)])].sort().map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </Select>
            </Field>
            <div className="g-btns">
              <Button
                kind="quiet"
                size="s"
                disabled={
                  !position.name.trim() ||
                  !position.lat ||
                  !position.lon ||
                  !Number.isFinite(+position.lat) ||
                  !Number.isFinite(+position.lon) ||
                  Math.abs(+position.lat) > 90 ||
                  Math.abs(+position.lon) > 180
                }
                onClick={() =>
                  choose({
                    name: position.name,
                    lat: +position.lat,
                    lon: +position.lon,
                    tz: position.tz,
                  })
                }
              >
                Use this place
              </Button>
              <Button kind="line" size="s" onClick={() => setManual(false)}>
                Search again
              </Button>
            </div>
          </Form>
        ) : (
          <>
            <Search
              label="City"
              placeholder="Search a city"
              value={query}
              onChange={setQuery}
              onChoose={choose}
              onFocus={() => {
                void loadCities().then(() => refresh((n) => n + 1))
              }}
              results={found.map((h) => ({
                id: h.place.name,
                value: h.place,
                title: h.place.name.split(',')[0],
                sub: h.sub,
              }))}
              empty={
                <>
                  <p className="g-hint">
                    GURU doesn't know “{query}”. Pick the nearest larger town. Within 50 km your
                    chart stays almost the same.
                  </p>
                  <LinkButton
                    onClick={() => {
                      setPosition({ ...position, name: query })
                      changed.current = true
                      setManual(true)
                    }}
                  >
                    Type in its position
                  </LinkButton>
                </>
              }
            />
            {zone && !query && (
              <>
                <div className="g-chips">
                  {suggestions.map((h) => (
                    <Chip key={h.place.name} onClick={() => choose(h.place)}>
                      {h.place.name.split(',')[0]}
                    </Chip>
                  ))}
                </div>
                <p className="g-hint">From the clock on your phone. Pick one or search.</p>
              </>
            )}
          </>
        )}
      </Group>
    </div>
  )
}
