import 'leaflet/dist/leaflet.css'

import L from 'leaflet'
import { useEffect, useRef } from 'react'

/** The same brick pin as the report form, drawn in CSS. */
const PIN_ICON = L.divIcon({
  className: '',
  html: '<span class="block h-7 w-7 -rotate-45 rounded-[50%_50%_50%_0] border-[3px] border-white bg-brick shadow-md"></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
})

/** A small map with a pin at a report's exact location, for staff finding it on the ground. */
export function LocationView({ latitude, longitude, label }: { latitude: number; longitude: number; label: string }) {
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!container.current) return
    const map = L.map(container.current, { scrollWheelZoom: false }).setView([latitude, longitude], 17)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)
    L.marker([latitude, longitude], { icon: PIN_ICON, title: label, alt: label, keyboard: false }).addTo(map)
    return () => {
      map.remove()
    }
  }, [latitude, longitude, label])

  return <div ref={container} className="h-64 w-full overflow-hidden rounded-lg border border-line bg-subtle" />
}
