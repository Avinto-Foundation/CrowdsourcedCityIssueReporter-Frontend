import 'leaflet/dist/leaflet.css'

import L from 'leaflet'
import { Crosshair, LoaderCircle, LocateFixed } from 'lucide-react'
import { useEffect, useId, useRef, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'

import type { LatLng } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import { isInValley, VALLEY_BOUNDS, VALLEY_CENTER } from '../../lib/valley'
import { ErrorMessage } from '../forms/ErrorMessage'
import { buttonClass } from '../ui/buttonStyles'

export interface LocationPickerProps {
  value: LatLng | null
  onChange: (location: LatLng) => void
  /** Shown under the map; marks the picker as invalid. */
  error?: string
  /** The first button, so a form can move focus here when the location is missing. */
  ref?: Ref<HTMLButtonElement>
}

/** A brick-red map pin drawn in CSS, so no marker images need bundling. */
const PIN_ICON = L.divIcon({
  className: '',
  html: '<span class="block h-7 w-7 -rotate-45 rounded-[50%_50%_50%_0] border-[3px] border-white bg-brick shadow-md"></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
})

const STREET_ZOOM = 17

type Notice = 'denied' | 'unavailable' | 'outside' | 'outsideMap' | null

/**
 * Choose the exact spot of a problem: click or tap the map to drop a pin and
 * drag it to adjust, use the device's location, or, from the keyboard, pan
 * the map and put the pin in its middle. The map stays within the valley.
 */
export function LocationPicker({ value, onChange, error, ref }: LocationPickerProps) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const onChangeRef = useRef(onChange)
  const valueRef = useRef(value)
  const [locating, setLocating] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const hintId = useId()
  const statusId = useId()

  useEffect(() => {
    onChangeRef.current = onChange
    valueRef.current = value
  })

  // Create the map once.
  useEffect(() => {
    if (!container.current) return
    const valley = L.latLngBounds([VALLEY_BOUNDS.minLat, VALLEY_BOUNDS.minLng], [VALLEY_BOUNDS.maxLat, VALLEY_BOUNDS.maxLng])
    const instance = L.map(container.current, { maxBounds: valley.pad(0.05), minZoom: 11 }).setView([VALLEY_CENTER.lat, VALLEY_CENTER.lng], 13)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(instance)
    instance.on('click', (event: L.LeafletMouseEvent) => {
      const picked = { lat: event.latlng.lat, lng: event.latlng.lng }
      if (!isInValley(picked)) {
        setNotice('outsideMap')
        return
      }
      setNotice(null)
      onChangeRef.current(picked)
    })
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
      marker.current = null
    }
  }, [])

  // Keep the pin where the value says.
  useEffect(() => {
    const instance = map.current
    if (!instance) return
    if (!value) {
      marker.current?.remove()
      marker.current = null
      return
    }
    if (!marker.current) {
      marker.current = L.marker([value.lat, value.lng], { icon: PIN_ICON, draggable: true, keyboard: false, title: t('report.location.pinLabel') }).addTo(instance)
      marker.current.on('dragend', () => {
        const position = marker.current!.getLatLng()
        const moved = { lat: position.lat, lng: position.lng }
        if (isInValley(moved)) {
          setNotice(null)
          onChangeRef.current(moved)
        } else {
          setNotice('outsideMap')
          const previous = valueRef.current
          if (previous) marker.current!.setLatLng([previous.lat, previous.lng])
        }
      })
    } else {
      marker.current.setLatLng([value.lat, value.lng])
    }
  }, [value, t])

  function locateMe() {
    if (!('geolocation' in navigator)) {
      setNotice('unavailable')
      return
    }
    setLocating(true)
    setNotice(null)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        const found = { lat: position.coords.latitude, lng: position.coords.longitude }
        if (!isInValley(found)) {
          setNotice('outside')
          return
        }
        onChange(found)
        map.current?.setView([found.lat, found.lng], STREET_ZOOM)
      },
      (failure) => {
        setLocating(false)
        setNotice(failure.code === failure.PERMISSION_DENIED ? 'denied' : 'unavailable')
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    )
  }

  function pinAtCentre() {
    const centre = map.current?.getCenter()
    if (!centre) return
    setNotice(null)
    onChange({ lat: centre.lat, lng: centre.lng })
  }

  // Five decimal places is about a metre. Nepali uses Devanagari digits.
  const coordinate = (degrees: number) => {
    const fixed = degrees.toFixed(5)
    return language === 'ne' ? fixed.replace(/\d/g, (digit) => '०१२३४५६७८९'[Number(digit)]) : fixed
  }

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex flex-col gap-0.5">
        <span className="text-label-lg text-ink">{t('report.location.label')}</span>
        <p id={hintId} className="text-label-sm text-muted">{t('report.location.hint')}</p>
      </div>
      <div className="flex flex-wrap gap-gutter-sm">
        <button
          ref={ref}
          type="button"
          name="location"
          onClick={locateMe}
          disabled={locating}
          aria-describedby={error ? `${statusId}-error` : undefined}
          className={buttonClass('secondary', 'sm')}
        >
          {locating ? <LoaderCircle size={18} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <LocateFixed size={18} aria-hidden="true" />}
          {locating ? t('report.location.locating') : t('report.location.useMine')}
        </button>
        <button type="button" onClick={pinAtCentre} className={buttonClass('secondary', 'sm')}>
          <Crosshair size={18} aria-hidden="true" />
          {t('report.location.pinCentre')}
        </button>
      </div>
      <div
        ref={container}
        role="region"
        aria-label={t('report.location.mapLabel')}
        aria-describedby={hintId}
        className={`z-0 h-80 w-full overflow-hidden rounded-sm border ${error ? 'border-wine' : 'border-line-strong'}`}
      />
      <p id={statusId} aria-live="polite" className="text-label-sm text-muted tabular-nums">
        {value ? t('report.location.placed', { lat: coordinate(value.lat), lng: coordinate(value.lng) }) : t('report.location.notPlaced')}
      </p>
      {notice && <ErrorMessage role="alert">{t(`report.location.${notice}`)}</ErrorMessage>}
      {error && <ErrorMessage id={`${statusId}-error`}>{error}</ErrorMessage>}
    </div>
  )
}
