/**
 * What District Admins and the Superadmin use to moderate reports: flags
 * raised by residents, hiding and restoring reports, requests to reopen
 * resolved reports, and removing comments.
 */
import { apiFetch } from './api'
import type { UserSummary } from './staff'
import type { FlagReason, IssuePriority, IssueStatus, Paginated } from './types'

export type FlagStatus = 'Pending' | 'Reviewed' | 'Dismissed'
export const FLAG_STATUSES: FlagStatus[] = ['Pending', 'Reviewed', 'Dismissed']

/** A resident's flag on a report, as the admin review list gives it. */
export interface IssueFlag {
  id: number
  issue: { id: number; title: string; status: IssueStatus; is_hidden: boolean }
  flagged_by: UserSummary | null
  reason: FlagReason
  details: string
  status: FlagStatus
  reviewed_by: UserSummary | null
  reviewed_at: string | null
  review_notes: string
  created_at: string
}

export interface FlagFilters {
  page?: number
  status?: FlagStatus
  reason?: FlagReason
}

/** Flags in the admin's district, or every flag for the Superadmin, newest first. */
export function listFlags(filters: FlagFilters, signal?: AbortSignal): Promise<Paginated<IssueFlag>> {
  return apiFetch('/issues/flags/', { query: { ...filters }, signal })
}

/** How the admin settles a flag: dismissed, reviewed, or reviewed with the report hidden. */
export type FlagDecision = 'dismiss' | 'review' | 'hide'

/**
 * Settle a pending flag. Hiding the report also settles its other pending
 * flags, and the reporter is told it was hidden.
 */
export function reviewFlag(flagId: number, decision: FlagDecision, notes: string): Promise<IssueFlag> {
  return apiFetch(`/issues/flags/${flagId}/review/`, {
    method: 'PATCH',
    body: { status: decision === 'dismiss' ? 'Dismissed' : 'Reviewed', hide_issue: decision === 'hide', notes },
  })
}

/** Hide a report from the public or show it again. The reporter is told. */
export async function setIssueHidden(issueId: number, hidden: boolean): Promise<void> {
  await apiFetch(`/issues/${issueId}/visibility/`, { method: 'PATCH', body: { is_hidden: hidden } })
}

export type ReopenStatus = 'Pending' | 'Approved' | 'Rejected'
export const REOPEN_STATUSES: ReopenStatus[] = ['Pending', 'Approved', 'Rejected']

/** A reporter's request to reopen a resolved report, as the admin review list gives it. */
export interface AdminReopenRequest {
  id: number
  issue: { id: number; title: string; status: IssueStatus; priority: IssuePriority }
  requested_by: UserSummary | null
  reason: string
  status: ReopenStatus
  reviewed_by: UserSummary | null
  review_remarks: string
  created_at: string
  reviewed_at: string | null
}

export function listReopenRequests(filters: { page?: number; status?: ReopenStatus }, signal?: AbortSignal): Promise<Paginated<AdminReopenRequest>> {
  return apiFetch('/issues/reopen-requests/', { query: { ...filters }, signal })
}

/** How many flags and reopening requests wait for a decision, for the sidebar. */
export async function countPending(signal?: AbortSignal): Promise<{ flags: number; reopen: number }> {
  const [flags, reopen] = await Promise.all([
    apiFetch<Paginated<unknown>>('/issues/flags/', { query: { status: 'Pending' }, signal }),
    apiFetch<Paginated<unknown>>('/issues/reopen-requests/', { query: { status: 'Pending' }, signal }),
  ])
  return { flags: flags.count, reopen: reopen.count }
}

/** Remove a comment from public view. Its author is told, with the reason if given. */
export async function removeComment(commentId: number, reason: string): Promise<void> {
  await apiFetch(`/issues/comments/${commentId}/remove/`, { method: 'POST', body: { reason } })
}

/** Fired after a moderation decision, so the sidebar counts refresh. */
export const MODERATION_CHANGED = 'civic-valley:moderation-changed'

export function announceModerationChange(): void {
  window.dispatchEvent(new Event(MODERATION_CHANGED))
}
