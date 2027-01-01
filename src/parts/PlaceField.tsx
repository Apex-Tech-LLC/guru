import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Place } from '../types'
import {
  loadCities,
  placesInZone,
  searchPlaces,
  PLACES,
  subOf,
  readPosition,
  nearestPlace,
  fold,
} from '../engine/places'
import { deviceWord } from '../lib/device'
import { Group, Field, Form, TextInput, Select } from './fields'
import { Chip } from './choices'
import { Button, IconButton, LinkButton } from './buttons'
import { Icon } from './icons'
import { Search } from './search'

export type CitiesStatus = 'idle' | 'loading' | 'ready' | 'offline'
export function placeSearchMessage(query: string, status: CitiesStatus): string | null {
  if (status === 'idle' || status === 'loading') return null
  return status === 'offline'
    ? 'GURU needs the internet once to find smaller towns.'
    : `GURU doesn't know “${query}”. Pick the nearest larger town. Within 50 km your chart stays almost the same.`
}
export function timeZones(): string[] {
  const known =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
  return [...new Set([...known, ...PLACES.map((p) => p.tz).filter((z): z is string => !!z)])].sort()
}
export function positionDetails(
  latitude: string,
  longitude: string,
  manualZone: string | null = null,
) {
  const a = readPosition(latitude),
    b = readPosition(longitude)
  if (a.length !== 1 || b.length !== 1 || Math.abs(a[0]) > 90 || Math.abs(b[0]) > 180) return null
  const near = nearestPlace(a[0], b[0])
  return {
    lat: a[0],
    lon: b[0],
    near,
    zone: manualZone ?? near?.place.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
  }
}
const placeKey = (place: Place) => `${place.name}:${place.lat}:${place.lon}`
const isBuiltin = (place: Place) =>
  PLACES.some(
    (p) =>
      fold(p.name.split(',')[0]) === fold(place.name.split(',')[0]) &&
      Math.abs(p.lat - place.lat) <= 0.01 &&
      Math.abs(p.lon - place.lon) <= 0.01,
  )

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
  const [query, setQuery] = useState('')
  const [manual, setManual] = useState(false)
  const [status, setStatus] = useState<CitiesStatus>('idle')
  const [zonePicked, setZonePicked] = useState(false)
  const [position, setPosition] = useState({
    name: '',
    lat: '',
    lon: '',
    tz: zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
  })
  const box = useRef<HTMLDivElement>(null),
    changed = useRef(false)
  const request = useRef<Promise<'ready' | 'offline'> | null>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const ensureCities = useCallback(() => {
    if (!request.current) {
      setStatus('loading')
      request.current = loadCities()
      void request.current.then((result) => {
        // Offline is not for ever: the next focus asks again.
        if (result === 'offline') request.current = null
        if (mounted.current) setStatus(result)
      })
    }
  }, [])
  useEffect(() => {
    if (value && !isBuiltin(value)) ensureCities()
  }, [value?.name, value?.lat, value?.lon, ensureCities])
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
  const details = positionDetails(position.lat, position.lon, zonePicked ? position.tz : null)
  const selectedZone = details?.zone ?? position.tz
  const emptyMessage = placeSearchMessage(query, status)
  const updatePosition = (part: 'lat' | 'lon', text: string) => {
    const pair = readPosition(text)
    setPosition((previous) =>
      pair.length === 2
        ? { ...previous, lat: String(pair[0]), lon: String(pair[1]) }
        : { ...previous, [part]: text },
    )
  }
  return (
    <div ref={box} data-cities={status}>
      <Group label={label}>
        {value ? (
          <div className="g-place">
            <Icon name="pin" />
            <span className="g-row-t">
              <b>{value.name.split(',')[0]}</b>
              <span>{subOf(value)}</span>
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
                    value={position.lat}
                    onChange={(e) => updatePosition('lat', e.target.value)}
                  />
                </Field>
                <Field label="Longitude">
                  <TextInput
                    value={position.lon}
                    onChange={(e) => updatePosition('lon', e.target.value)}
                  />
                </Field>
              </div>
              <p className="g-hint">
                {details?.near
                  ? `Near ${details.near.place.name}${details.near.sub ? ', ' + details.near.sub : ''}.`
                  : 'Press and hold on the place in a map app. It shows both numbers.'}
              </p>
            </div>
            <Field label="Time zone">
              <Select
                value={selectedZone}
                onChange={(e) => {
                  setZonePicked(true)
                  setPosition({ ...position, tz: e.target.value })
                }}
              >
                {[...new Set([selectedZone, ...timeZones()])].sort().map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </Select>
            </Field>
            <div className="g-btns">
              <Button
                kind="quiet"
                size="s"
                disabled={!position.name.trim() || !details}
                onClick={() => {
                  if (details)
                    choose({
                      name: position.name.trim(),
                      lat: details.lat,
                      lon: details.lon,
                      tz: details.zone,
                    })
                }}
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
              listLabel="Cities"
              placeholder="Search a city"
              value={query}
              onChange={setQuery}
              onChoose={choose}
              onFocus={ensureCities}
              results={found.map((h) => ({
                id: placeKey(h.place),
                value: h.place,
                title: h.place.name.split(',')[0],
                sub: h.sub,
              }))}
              empty={
                <>
                  {emptyMessage && <p className="g-hint">{emptyMessage}</p>}
                  <LinkButton
                    onClick={() => {
                      setPosition({
                        name: query,
                        lat: '',
                        lon: '',
                        tz: zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
                      })
                      setZonePicked(false)
                      changed.current = true
                      setManual(true)
                      ensureCities()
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
                    <Chip key={placeKey(h.place)} onClick={() => choose(h.place)}>
                      {h.place.name.split(',')[0]}
                    </Chip>
                  ))}
                </div>
                <p className="g-hint">From the clock on your {deviceWord()}. Pick one or search.</p>
              </>
            )}
          </>
        )}
      </Group>
    </div>
  )
}
