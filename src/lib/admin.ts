/**
 * The dashboard figures and staff account management used by District
 * Admins and the Superadmin. Municipality Staff can see the dashboard too.
 */
import { apiFetch } from './api'
import type { UserRole } from './auth'
import { listAllPages } from './issues'
import type { IssuePriority, IssueStatus, Municipality } from './types'

export const DASHBOARD_PERIODS = ['all', 'week', 'month', 'custom'] as const
export type DashboardPeriod = (typeof DASHBOARD_PERIODS)[number]

export interface DashboardQuery {
  period: DashboardPeriod
  /** YYYY-MM-DD (AD), for the custom period only. */
  start_date?: string
  end_date?: string
}

export interface AffectedWard {
  ward_id: number
  ward_number: number
  municipality_name: string
  district_name: string
  total_issues: number
  open_issues: number
}

export interface AffectedMunicipality {
  municipality_id: number
  municipality_name: string
  district_name: string
  total_issues: number
  open_issues: number
}

interface ResolutionGroup {
  id: number
  total_issues: number
  resolved_issues: number
  resolution_rate: number
  average_resolution_hours: number | null
}

export interface CategoryResolution extends ResolutionGroup {
  category__category_name_en: string
  category__category_name_ne: string
}

export interface MunicipalityResolution extends ResolutionGroup {
  ward__municipality__municipality_name: string
}

export interface WaitingIssue {
  id: number
  title: string
  status: IssueStatus
  priority: IssuePriority
  days_open: number
}

/** GET /issues/dashboard/: figures for the reports the user looks after. */
export interface Dashboard {
  total_issues: number
  status_counts: Record<IssueStatus, number>
  priority_counts: Record<IssuePriority, number>
  most_affected_areas: { wards: AffectedWard[]; municipalities: AffectedMunicipality[] }
  resolution: {
    resolved_issues: number
    open_issues: number
    /** Percentage, or null when there are no reports. */
    resolution_rate: number | null
    timed_resolutions: number
    average_resolution_hours: number | null
    fastest_resolution_hours: number | null
    slowest_resolution_hours: number | null
    open_over_7_days: number
    open_over_30_days: number
    longest_waiting: WaitingIssue[]
    by_category: CategoryResolution[]
    by_municipality: MunicipalityResolution[]
  }
  feedback: { total_feedback: number; rated_feedback: number; average_rating: number | null }
}

export function getDashboard(query: DashboardQuery, signal?: AbortSignal): Promise<Dashboard> {
  const custom = query.period === 'custom'
  return apiFetch('/issues/dashboard/', {
    query: { period: query.period, start_date: custom ? query.start_date : undefined, end_date: custom ? query.end_date : undefined },
    signal,
  })
}

/** Every municipality, so names the dashboard gives in English can be shown in Nepali. */
export function listAllMunicipalities(signal?: AbortSignal): Promise<Municipality[]> {
  return listAllPages('/geography/municipalities/', {}, signal)
}

/** The roles a Superadmin can create accounts for. */
export const CREATABLE_ROLES = ['Municipality Staff', 'District Admin'] as const
export type CreatableRole = (typeof CREATABLE_ROLES)[number]

/** An account as GET /auth/manage-users/ lists it. */
export interface ManagedUser {
  id: number
  username: string
  full_name: string
  email: string
  phone_number: string
  role_name: UserRole
  district_name: string | null
  municipality_name: string | null
  is_active: boolean
  date_joined: string
}

/**
 * The accounts the user manages: every account for the Superadmin, their
 * district's Municipality Staff for a District Admin. The backend has no
 * role filter, so the whole list is loaded and filtered on the page.
 */
export function listManagedUsers(signal?: AbortSignal): Promise<ManagedUser[]> {
  return listAllPages('/auth/manage-users/', {}, signal)
}

export async function setAccountActive(userId: number, isActive: boolean): Promise<void> {
  await apiFetch(`/auth/manage-users/${userId}/status/`, { method: 'PATCH', body: { is_active: isActive } })
}

export interface NewStaffAccount {
  full_name: string
  email: string
  username: string
  phone_number: string
  password: string
  password_confirm: string
  role_name: CreatableRole
  /** Required for a District Admin. */
  district: number | null
  /** Required for Municipality Staff. */
  municipality: number | null
}

/** Superadmin only. The new account must verify its email before logging in. */
export function createStaffAccount(account: NewStaffAccount): Promise<{ message: string; user: { id: number; email: string } }> {
  return apiFetch('/auth/create-staff/', { method: 'POST', body: account })
}
