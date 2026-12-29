import 'leaflet/dist/leaflet.css'

import L from 'leaflet'
import { HeatLayer } from 'leaflet.heat'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { formatNumber } from '../../lib/dates'
import { REGISTER_DIGITS } from '../../lib/issues'
import { escapeHtml, HEAT_GRADIENT, heatMax, HEAT_SPREADS, heatPoints, type Heatmap, type MapPlace } from '../../lib/map'
import { usePreferences } from '../../lib/preferences'
import { VALLEY_BOUNDS, VALLEY_CENTER } from '../../lib/valley'

export type MapView = 'markers' | 'heatmap'

export interface IssueMapProps {
  view: MapView
  places: MapPlace[]
  heatmap: Heatmap | null
  /** How far each area's glow reaches: an index into HEAT_SPREADS. */
  spread?: number
}

const MIN_ZOOM = 11

/**
 * The valley map with either one marker per place (reports share a place
 * because public locations are rounded to about 1 km) or a heatmap glow that
 * grows warmer where reports are close together.
 * Links in marker popups open reports without reloading the page.
 */
export function IssueMap({ view, places, heatmap, spread = 2 }: IssueMapProps) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const navigate = useNavigate()
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const heat = useRef<HeatLayer | null>(null)
  const navigateRef = useRef(navigate)

  useEffect(() => {
    navigateRef.current = navigate
  })

  // Create the map once.
  useEffect(() => {
    const element = container.current
    if (!element) return
    const valley = L.latLngBounds([VALLEY_BOUNDS.minLat, VALLEY_BOUNDS.minLng], [VALLEY_BOUNDS.maxLat, VALLEY_BOUNDS.maxLng])
    const instance = L.map(element, { maxBounds: valley.pad(0.05), minZoom: MIN_ZOOM }).setView([VALLEY_CENTER.lat, VALLEY_CENTER.lng], 12)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(instance)
    layer.current = L.layerGroup().addTo(instance)
    map.current = instance

    // Popup links are plain HTML; open them inside the app.
    const openLink = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-issue-link]')
      if (!link) return
      event.preventDefault()
      navigateRef.current(link.getAttribute('href') ?? '/issues')
    }
    element.addEventListener('click', openLink)

    return () => {
      element.removeEventListener('click', openLink)
      instance.remove()
      map.current = null
      layer.current = null
    }
  }, [])

  // Draw the markers or the heatmap.
  useEffect(() => {
    const group = layer.current
    if (!group) return
    group.clearLayers()

    if (view === 'markers') {
      for (const place of places) {
        const count = place.issues.length
        const label = t('map.placeCount', { count, number: formatNumber(count, language) })
        const icon = L.divIcon({
          className: '',
          html: `<span class="flex h-9 min-w-9 items-center justify-center rounded-full border-2 border-white px-1.5 text-label-sm font-semibold text-white shadow-md ${place.open ? 'bg-brick' : 'bg-leaf'}">${escapeHtml(formatNumber(count, language))}</span>`,
          iconSize: [36, 36],
          iconAnchor: [18, 18],
          popupAnchor: [0, -18],
        })
        const items = place.issues
          .map((issue) => {
            const number = t('issue.number', { number: formatNumber(issue.id, language, REGISTER_DIGITS) })
            const category = language === 'ne' ? issue.category.name_ne : issue.category.name_en
            return `<li><a href="/issues/${issue.id}" data-issue-link class="map-popup-link font-semibold underline decoration-teal-soft underline-offset-2 hover:decoration-teal">${escapeHtml(issue.title)}</a><span class="block text-muted">${escapeHtml(`${number} · ${t(`status.${issue.status}`)} · ${category}`)}</span></li>`
          })
          .join('')
        L.marker([place.latitude, place.longitude], { icon, title: label, alt: label, keyboard: true })
          .bindPopup(`<div class="flex min-w-56 flex-col gap-2 text-body-sm text-ink"><strong class="block font-semibold">${escapeHtml(label)}</strong><ul class="flex max-h-64 flex-col gap-2 overflow-y-auto">${items}</ul></div>`)
          .addTo(group)
      }
    } else if (heatmap) {
      // Colours keep the same meaning at every zoom; see heatMax.
      heat.current = new HeatLayer(heatPoints(heatmap), { max: heatMax(heatmap), maxZoom: MIN_ZOOM, minOpacity: 0.45, gradient: HEAT_GRADIENT })
      // The plugin's types do not line up with @types/leaflet; it is an ordinary layer.
      group.addLayer(heat.current as unknown as L.Layer)
    }
    return () => {
      heat.current = null
    }
  }, [view, places, heatmap, language, t])

  // Applied separately so changing the spread does not rebuild the layer.
  useEffect(() => {
    const radius = HEAT_SPREADS[spread] ?? HEAT_SPREADS[2]
    heat.current?.setOptions({ radius, blur: Math.round(radius * 0.8) })
  }, [spread, view, heatmap])

  return <div ref={container} className="h-[60vh] min-h-96 w-full overflow-hidden rounded-lg border border-line bg-subtle" />
}
