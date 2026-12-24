/**
 * Backend calls for issues, categories and geography.
 */
import { apiFetch, buildUrl } from './api'
import type { Category, District, IssueImage, IssueStatus, Municipality, Paginated, PublicIssue, Ward } from './types'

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
async function listAllPages<T>(path: string, query: Record<string, number>, signal?: AbortSignal): Promise<T[]> {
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
