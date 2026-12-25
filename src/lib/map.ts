/**
 * Data for the public map: reports at their approximate (about 1 km)
 * locations, and report counts per grid cell for the heatmap.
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

/** The south-west and north-east corners of a heatmap cell, as [lat, lng] pairs. */
export function cellBounds(cell: HeatmapCell, precision: number): [[number, number], [number, number]] {
  const half = 0.5 / 10 ** precision
  return [
    [cell.latitude - half, cell.longitude - half],
    [cell.latitude + half, cell.longitude + half],
  ]
}

/** How strongly to shade a cell: 0.35 for the fewest reports up to 0.85 for the most. */
export function cellOpacity(count: number, maxCount: number): number {
  if (maxCount <= 1) return 0.6
  return 0.35 + (0.5 * (count - 1)) / (maxCount - 1)
}

/** Make text safe to put inside HTML that Leaflet renders. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] as string)
}
