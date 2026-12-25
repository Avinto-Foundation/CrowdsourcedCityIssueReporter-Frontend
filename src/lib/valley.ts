/**
 * The area Civic Valley covers. Reports must be placed inside these bounds;
 * they match ISSUE_LOCATION_BOUNDS in the backend settings.
 */
import type { LatLng } from './issues'

export const VALLEY_BOUNDS = { minLat: 27.35, maxLat: 27.85, minLng: 85.15, maxLng: 85.58 } as const

/** Kathmandu Durbar Square, roughly the middle of the valley's built-up area. */
export const VALLEY_CENTER: LatLng = { lat: 27.7041, lng: 85.3075 }

export function isInValley({ lat, lng }: LatLng): boolean {
  return lat >= VALLEY_BOUNDS.minLat && lat <= VALLEY_BOUNDS.maxLat && lng >= VALLEY_BOUNDS.minLng && lng <= VALLEY_BOUNDS.maxLng
}
