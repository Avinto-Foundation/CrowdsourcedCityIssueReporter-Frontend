/**
 * Backend calls for issues, categories and geography.
 */
import { apiFetch, buildUrl } from './api'
import type {
  Category,
  District,
  DuplicateCheckResult,
  IssueImage,
  IssueStatus,
  Municipality,
  Paginated,
  PublicIssue,
  PublicIssueDetail,
  StatusHistoryEntry,
  Ward,
} from './types'

/** Report numbers are shown with leading zeros, like entries in a ward office register. */
export const REGISTER_DIGITS = 4

/** Issues per page of the public list (the backend's page size). */
export const ISSUES_PAGE_SIZE = 10

/** Sort orders the public list offers. Priority is left out: the public pages do not show it. */
export const ISSUE_SORTS = ['newest', 'oldest', 'recently_updated', 'most_upvoted'] as const

export type IssueSort = (typeof ISSUE_SORTS)[number]

/** Filters accepted by the public issue list. */
export interface IssueListFilters {
  page?: number
  search?: string
  status?: IssueStatus
  category?: number
  district?: number
  municipality?: number
  ward?: number
  sort?: string
}

/** Get one page of public issues, newest first unless `sort` says otherwise. */
export function listIssues(filters: IssueListFilters = {}, signal?: AbortSignal): Promise<Paginated<PublicIssue>> {
  return apiFetch('/issues/', { query: { ...filters }, signal })
}

/** Get one public issue. Missing and hidden issues fail with a 404 ApiError. */
export function getIssue(issueId: number, signal?: AbortSignal): Promise<PublicIssueDetail> {
  return apiFetch(`/issues/${issueId}/`, { signal })
}

/** Get an issue's status changes, oldest first. Its submission is not an entry. */
export function listStatusHistory(issueId: number, signal?: AbortSignal): Promise<StatusHistoryEntry[]> {
  return apiFetch(`/issues/${issueId}/status-history/`, { signal })
}

/** Count the public issues that match the filters. */
export async function countIssues(filters: IssueListFilters = {}, signal?: AbortSignal): Promise<number> {
  const page = await listIssues(filters, signal)

  return page.count
}

/** Count public issues in any of the given statuses, within the other filters. */
export async function countIssuesInStatuses(
  statuses: IssueStatus[],
  signal?: AbortSignal,
  filters: Omit<IssueListFilters, 'status'> = {},
): Promise<number> {
  const counts = await Promise.all(statuses.map((status) => countIssues({ ...filters, status }, signal)))

  return counts.reduce((total, count) => total + count, 0)
}

export interface CategoryCounts {
  total: number
  /** Assigned or in progress. */
  inProgress: number
}

/** How many public reports a category has, and how many are being worked on. */
export async function countCategoryIssues(category: number, signal?: AbortSignal): Promise<CategoryCounts> {
  const [total, inProgress] = await Promise.all([
    countIssues({ category }, signal),
    countIssuesInStatuses(['Assigned', 'In Progress'], signal, { category }),
  ])

  return { total, inProgress }
}

/** List the photos attached to an issue. */
export function listIssueImages(issueId: number, signal?: AbortSignal): Promise<Paginated<IssueImage>> {
  return apiFetch(`/issues/${issueId}/images/`, { signal })
}

/** URL of a photo's image file, for use in an `<img>` element. */
export function issueImageUrl(imageId: number): string {
  return buildUrl(`/issues/images/${imageId}/`)
}

/** The location of a new report, as latitude and longitude in degrees. */
export interface LatLng {
  lat: number
  lng: number
}

/** What a resident sends to report an issue. */
export interface NewIssue {
  category: number
  ward: number
  title: string
  description: string
  location: LatLng
}

/** The backend stores coordinates with 6 decimal places (about 10 cm) and rejects more. */
function coordinate(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

/** Report a new issue. Only registered users can; staff and admins get a 403. */
export function createIssue(issue: NewIssue): Promise<PublicIssue> {
  const { location, ...fields } = issue
  return apiFetch('/issues/create/', {
    method: 'POST',
    body: { ...fields, latitude: coordinate(location.lat), longitude: coordinate(location.lng) },
  })
}

/** Attach one of the reporter's photos (at most 3) to their new report. */
export function uploadReportPhoto(issueId: number, photo: Blob, fileName: string): Promise<IssueImage> {
  const body = new FormData()
  body.append('image', photo, fileName)
  body.append('image_type', 'Reporter')
  return apiFetch(`/issues/${issueId}/images/`, { method: 'POST', body })
}

/** Find public reports in the same category near a location. */
export function checkDuplicates(category: number, location: LatLng, signal?: AbortSignal): Promise<DuplicateCheckResult> {
  return apiFetch('/issues/check-duplicates/', {
    method: 'POST',
    body: { category, latitude: coordinate(location.lat), longitude: coordinate(location.lng) },
    signal,
  })
}

/** List the active issue categories. */
export function listCategories(signal?: AbortSignal): Promise<Paginated<Category>> {
  return apiFetch('/categories/', { signal })
}

/** List the Kathmandu Valley districts. */
export function listDistricts(signal?: AbortSignal): Promise<Paginated<District>> {
  return apiFetch('/geography/districts/', { signal })
}

/** Count the municipalities covered by the platform. */
export async function countMunicipalities(signal?: AbortSignal): Promise<number> {
  const page = await apiFetch<Paginated<unknown>>('/geography/municipalities/', { signal })

  return page.count
}

/** Most pages a list will follow, so a broken `next` link cannot loop forever. */
const MAX_PAGES = 20

/** Get every item of a paginated list, page by page. */
export async function listAllPages<T>(path: string, query: Record<string, number>, signal?: AbortSignal): Promise<T[]> {
  const items: T[] = []
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await apiFetch<Paginated<T>>(path, { query: { ...query, page }, signal })
    items.push(...result.results)
    if (!result.next) break
  }
  return items
}

/** List every municipality in a district. */
export function listMunicipalities(districtId: number, signal?: AbortSignal): Promise<Municipality[]> {
  return listAllPages('/geography/municipalities/', { district_id: districtId }, signal)
}

/** List every ward in a municipality, in ward number order. */
export function listWards(municipalityId: number, signal?: AbortSignal): Promise<Ward[]> {
  return listAllPages('/geography/wards/', { municipality_id: municipalityId }, signal)
}
