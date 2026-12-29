/**
 * What Municipality Staff, District Admins and the Superadmin use to look
 * after reports: their lists, full report details and every recorded change.
 */
import { apiFetch } from './api'
import { announceModerationChange } from './moderation'
import type { AuthUser, UserRole } from './auth'
import type { IssueImage, IssuePriority, IssueStatus, Paginated, PublicIssue } from './types'

export const STAFF_ROLES: UserRole[] = ['Municipality Staff', 'District Admin', 'Superadmin']
export const ADMIN_ROLES: UserRole[] = ['District Admin', 'Superadmin']
export const ISSUE_PRIORITIES: IssuePriority[] = ['Low', 'Medium', 'High', 'Urgent']

export function isStaff(user: AuthUser | null): boolean {
  return Boolean(user && STAFF_ROLES.includes(user.role))
}

export function isAdmin(user: AuthUser | null): boolean {
  return Boolean(user && ADMIN_ROLES.includes(user.role))
}

export interface UserSummary {
  id: number
  full_name: string
  role: UserRole
}

/**
 * A report with what only responsible staff see: its reporter, assignee and
 * exact location. The backend sends the exact coordinates as decimal text,
 * such as "27.717213", not as numbers.
 */
export interface StaffIssue extends Omit<PublicIssue, 'latitude' | 'longitude'> {
  latitude: string
  longitude: string
  is_hidden: boolean
  reporter: { id: number; full_name: string; email: string }
  assigned_to: number | null
  assigned_to_details: UserSummary | null
}

export interface StaffIssueFilters {
  page?: number
  search?: string
  status?: IssueStatus
  priority?: IssuePriority
  /** Admins only: true for reports nobody is assigned to. */
  unassigned?: boolean
  /** Admins only: open reports not updated for this many days. */
  inactive_days?: number
}

export interface StaffStatusEntry {
  id: number
  previous_status: IssueStatus
  new_status: IssueStatus
  entry_type: 'Status Change' | 'Reopen Rejected'
  changed_by: UserSummary | null
  remarks: string
  created_at: string
}

export interface AssignmentEntry {
  id: number
  previous_assignee: UserSummary | null
  new_assignee: UserSummary | null
  assigned_by: UserSummary | null
  created_at: string
}

export interface PriorityEntry {
  id: number
  previous_priority: IssuePriority
  new_priority: IssuePriority
  changed_by: UserSummary | null
  remarks: string
  created_at: string
}

export interface IssueHistory {
  statuses: StaffStatusEntry[]
  assignments: AssignmentEntry[]
  priorities: PriorityEntry[]
}

/** Reports assigned to the signed-in Municipality Staff member. */
export function listAssignedIssues(filters: StaffIssueFilters, signal?: AbortSignal): Promise<Paginated<StaffIssue>> {
  return apiFetch('/issues/assigned/', { query: { ...filters, unassigned: undefined, inactive_days: undefined }, signal })
}

/** Reports in the admin's district, or every report for the Superadmin. */
export function listAdminIssues(filters: StaffIssueFilters, signal?: AbortSignal): Promise<Paginated<StaffIssue>> {
  return apiFetch('/issues/admin/', { query: { ...filters, unassigned: filters.unassigned ? 'true' : undefined }, signal })
}

export function getStaffIssue(issueId: number, signal?: AbortSignal): Promise<StaffIssue> {
  return apiFetch(`/issues/admin/${issueId}/`, { signal })
}

/** Every recorded change. Responsible staff are told who made each one and their remarks. */
export async function getIssueHistory(issueId: number, signal?: AbortSignal): Promise<IssueHistory> {
  const [statuses, assignments, priorities] = await Promise.all([
    apiFetch<StaffStatusEntry[]>(`/issues/${issueId}/status-history/`, { signal }),
    apiFetch<AssignmentEntry[]>(`/issues/${issueId}/assignment-history/`, { signal }),
    apiFetch<PriorityEntry[]>(`/issues/${issueId}/priority-history/`, { signal }),
  ])
  return { statuses, assignments, priorities }
}

/** The assigned staff member's steps: Assigned → In Progress → Resolved. */
export async function updateWorkStatus(issueId: number, status: 'In Progress' | 'Resolved', remarks: string): Promise<void> {
  await apiFetch(`/issues/${issueId}/status/`, { method: 'PATCH', body: { status, remarks } })
}

/** A photo of the work, shown on the report as a progress photo. */
export function uploadProgressPhoto(issueId: number, photo: Blob, fileName: string): Promise<IssueImage> {
  const body = new FormData()
  body.append('image', photo, fileName)
  body.append('image_type', 'Progress')
  return apiFetch(`/issues/${issueId}/images/`, { method: 'POST', body })
}

/** How long after a report is resolved its reporter may ask to reopen it, and so before it can be closed. */
export const REOPEN_WINDOW_DAYS = 7

/** When the report can be closed: the reopening window after it was last marked resolved. */
export function closableFrom(history: IssueHistory): Date | null {
  const resolutions = history.statuses.filter((entry) => entry.entry_type === 'Status Change' && entry.new_status === 'Resolved')
  const last = resolutions.map((entry) => entry.created_at).sort().at(-1)
  if (!last) return null
  return new Date(new Date(last).getTime() + REOPEN_WINDOW_DAYS * 24 * 60 * 60 * 1000)
}

export interface AssignableStaff {
  id: number
  full_name: string
  username: string
  open_issue_count: number
}

export interface ReopenRequest {
  id: number
  issue: { id: number; title: string; status: IssueStatus; priority: IssuePriority }
  requested_by: UserSummary | null
  reason: string
  status: 'Pending' | 'Approved' | 'Rejected'
  created_at: string
}

/** Active staff of the report's municipality, least busy first. Admins only. */
export function listAssignableStaff(issueId: number, signal?: AbortSignal): Promise<AssignableStaff[]> {
  return apiFetch(`/issues/${issueId}/assignable-staff/`, { signal })
}

/** The reporter's request to reopen this report that is waiting for a decision, if any. Admins only. */
export async function getPendingReopenRequest(issueId: number, signal?: AbortSignal): Promise<ReopenRequest | null> {
  const requests = await apiFetch<Paginated<ReopenRequest>>('/issues/reopen-requests/', { query: { status: 'Pending', issue: issueId }, signal })
  return requests.results[0] ?? null
}

/** Admins' status steps: Submitted → Under Review, and Resolved → Closed. */
export async function updateAdminStatus(issueId: number, status: 'Under Review' | 'Closed', remarks: string): Promise<void> {
  await apiFetch(`/issues/${issueId}/admin-status/`, { method: 'PATCH', body: { status, remarks } })
}

/** Assigns or reassigns the report. A report not yet assigned moves to Assigned. */
export async function assignIssue(issueId: number, staffId: number): Promise<void> {
  await apiFetch(`/issues/${issueId}/assign/`, { method: 'PATCH', body: { assigned_to: staffId } })
}

export async function updatePriority(issueId: number, priority: IssuePriority, remarks: string): Promise<void> {
  await apiFetch(`/issues/${issueId}/priority/`, { method: 'PATCH', body: { priority, remarks } })
}

/** Approving moves the report back to Under Review; rejecting keeps it resolved. */
export async function reviewReopenRequest(requestId: number, status: 'Approved' | 'Rejected', remarks: string): Promise<void> {
  await apiFetch(`/issues/reopen-requests/${requestId}/review/`, { method: 'PATCH', body: { status, review_remarks: remarks } })
  announceModerationChange()
}
