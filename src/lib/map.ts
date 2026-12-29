/**
 * Data for the public map: reports at their approximate (about 1 km)
 * locations, and report counts per area of about 1 km for the heatmap.
 */
import { apiFetch } from './api'
import type { CategoryDetails, IssuePriority, IssueStatus, Paginated } from './types'

export interface MapFilters {
  status?: IssueStatus
  category?: number
  district?: number
}

/** A report on the map. Its location is rounded to 2 decimals (about 1 km). */
export interface MapIssue {
  id: number
  title: string
  category: CategoryDetails
  status: IssueStatus
  priority: IssuePriority
  latitude: number
  longitude: number
  created_at: string
}

export interface HeatmapCell {
  latitude: number
  longitude: number
  count: number
}

export interface Heatmap {
  /** Decimal places the cells are rounded to: 2 is about 1.1 km. */
  precision: number
  total_issues: number
  max_count: number
  points: HeatmapCell[]
}

/** Reports that share one rounded location, shown as one marker. */
export interface MapPlace {
  latitude: number
  longitude: number
  issues: MapIssue[]
  /** At least one of them is not yet resolved or closed. */
  open: boolean
}

const MAP_PAGE_SIZE = 500

/** Every visible report matching the filters, newest first. */
export async function listMapIssues(filters: MapFilters, signal?: AbortSignal): Promise<MapIssue[]> {
  const issues: MapIssue[] = []
  for (let page = 1; ; page++) {
    const data = await apiFetch<Paginated<MapIssue>>('/issues/map/', { query: { ...filters, page, page_size: MAP_PAGE_SIZE }, signal })
    issues.push(...data.results)
    if (!data.next) return issues
  }
}

export function getHeatmap(filters: MapFilters, signal?: AbortSignal): Promise<Heatmap> {
  return apiFetch('/issues/heatmap/', { query: { ...filters }, signal })
}

const DONE: IssueStatus[] = ['Resolved', 'Closed']

/** Group reports by their rounded location, busiest places first. */
export function groupByPlace(issues: MapIssue[]): MapPlace[] {
  const places = new Map<string, MapPlace>()
  for (const issue of issues) {
    const key = `${issue.latitude},${issue.longitude}`
    let place = places.get(key)
    if (!place) {
      place = { latitude: issue.latitude, longitude: issue.longitude, issues: [], open: false }
      places.set(key, place)
    }
    place.issues.push(issue)
    if (!DONE.includes(issue.status)) place.open = true
  }
  return [...places.values()].sort((a, b) => b.issues.length - a.issues.length)
}

/**
 * The heatmap's colours, from a few reports to the most: pale yellow through
 * amber and orange to the site's brick red. The legend uses the same stops.
 */
export const HEAT_GRADIENT: Record<number, string> = {
  0.1: '#f3e3a0',
  0.4: '#efb24f',
  0.7: '#e0793a',
  1: '#b4472c',
}

/** How far each area's glow reaches, in screen pixels, from narrow to wide. The middle is about 1 km at the starting zoom. */
export const HEAT_SPREADS = [14, 20, 28, 38, 50]
export const DEFAULT_SPREAD = 2

/**
 * How many reports in one area it takes to reach the hottest colour. A fixed
 * floor keeps a lone report from looking like a hotspot when every area has
 * only one or two; busier maps scale to their busiest area.
 */
export const HEAT_FULL_AT = 5

export function heatMax(heatmap: Heatmap): number {
  return Math.max(HEAT_FULL_AT, heatmap.max_count)
}

/** The heatmap's areas as [lat, lng, reports] points for the glow. */
export function heatPoints(heatmap: Heatmap): [number, number, number][] {
  return heatmap.points.map((cell) => [cell.latitude, cell.longitude, cell.count])
}

/** An area of the heatmap with the reports in it. */
export interface BusyArea {
  latitude: number
  longitude: number
  count: number
  issues: MapIssue[]
}

/**
 * The areas with the most reports, busiest first, each with the reports that
 * round to it, so the list can name them. Ties keep the backend's order.
 */
export function busiestAreas(heatmap: Heatmap, issues: MapIssue[], limit = 5): BusyArea[] {
  const key = (latitude: number, longitude: number) => `${latitude.toFixed(heatmap.precision)},${longitude.toFixed(heatmap.precision)}`
  const byArea = new Map<string, MapIssue[]>()
  for (const issue of issues) {
    const area = key(Number(issue.latitude), Number(issue.longitude))
    byArea.set(area, [...(byArea.get(area) ?? []), issue])
  }
  return [...heatmap.points]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((cell) => ({ ...cell, issues: byArea.get(key(cell.latitude, cell.longitude)) ?? [] }))
}

/** Make text safe to put inside HTML that Leaflet renders. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] as string)
}
