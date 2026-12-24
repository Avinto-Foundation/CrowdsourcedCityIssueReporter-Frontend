/**
 * Backend calls for issues, categories and geography.
 */
import { apiFetch, buildUrl } from './api'
import type { Category, District, IssueImage, IssueStatus, Paginated, PublicIssue } from './types'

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

/** Count public issues in any of the given statuses. */
export async function countIssuesInStatuses(statuses: IssueStatus[], signal?: AbortSignal): Promise<number> {
  const counts = await Promise.all(statuses.map((status) => countIssues({ status }, signal)))

  return counts.reduce((total, count) => total + count, 0)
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
