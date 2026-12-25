/** Shapes of the backend API responses used by the frontend. */

export type IssueStatus = 'Submitted' | 'Under Review' | 'Assigned' | 'In Progress' | 'Resolved' | 'Closed'

export const ISSUE_STATUSES: IssueStatus[] = ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Closed']

export type IssuePriority = 'Low' | 'Medium' | 'High' | 'Urgent'

/** A page of results from a paginated list endpoint. */
export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface WardDetails {
  id: number
  ward_number: number
  municipality: number
  municipality_name: string
  municipality_name_ne: string
  district: number
  district_name: string
  district_name_ne: string
}

export interface CategoryDetails {
  id: number
  name_en: string
  name_ne: string
}

/** An issue as returned by the public issue list and detail endpoints. */
export interface PublicIssue {
  id: number
  category: number
  category_details: CategoryDetails
  ward: number
  ward_details: WardDetails
  title: string
  description: string
  latitude: number
  longitude: number
  status: IssueStatus
  priority: IssuePriority
  upvote_count: number
  downvote_count: number
  created_at: string
  updated_at: string
}

/** An issue from the public detail endpoint, with the signed-in user's relationship to it. */
export interface PublicIssueDetail extends PublicIssue {
  user_vote: 'Up' | 'Down' | null
  /** The signed-in user follows it. */
  is_subscribed: boolean
  /** The signed-in user has flagged it. */
  has_flagged: boolean
  /** The signed-in user reported it. */
  is_reporter: boolean
  /** Hidden by an administrator. Only the reporter and responsible staff can open a hidden report. */
  is_hidden: boolean
  /** For the reporter of a Resolved report: until when they can ask to reopen it. Otherwise null. */
  reopen_deadline: string | null
  /** The reporter has a reopening request waiting for review. */
  has_pending_reopen_request: boolean
  /** The reporter has already given feedback. */
  has_given_feedback: boolean
}

/** A public comment. Authors are only identified by their account number. */
export interface IssueComment {
  id: number
  issue: number
  user: number
  content: string
  created_at: string
  updated_at: string
}

export type FlagReason = 'Inappropriate' | 'Fake' | 'Duplicate' | 'Misleading'

export const FLAG_REASONS: FlagReason[] = ['Fake', 'Duplicate', 'Misleading', 'Inappropriate']

/** One entry in an issue's public status timeline. */
export interface StatusHistoryEntry {
  id: number
  previous_status: IssueStatus
  new_status: IssueStatus
  /** A declined reopening request leaves the status unchanged but is still recorded. */
  entry_type: 'Status Change' | 'Reopen Rejected'
  created_at: string
}

/** A nearby report in the same category, from the duplicate check. */
export interface PossibleDuplicate {
  issue: PublicIssue
  distance_meters: number
}

export interface DuplicateCheckResult {
  radius_meters: number
  count: number
  possible_duplicates: PossibleDuplicate[]
}

export interface IssueImage {
  id: number
  issue: number
  uploaded_by: number
  file_name: string
  content_type: string
  image_type: 'Reporter' | 'Progress'
  uploaded_at: string
}

export interface Category {
  id: number
  category_name_en: string
  category_name_ne: string
  description_en: string
  description_ne: string
  is_active: boolean
  created_at: string
}

export interface District {
  id: number
  district_name: string
  district_name_ne: string
}

export interface Municipality {
  id: number
  district: number
  district_name: string
  district_name_ne: string
  municipality_name: string
  municipality_name_ne: string
}

/** A ward as the geography endpoint returns it. */
export type Ward = WardDetails

/** An in-app notification for the signed-in user. The backend writes the message in English. */
export interface IssueNotification {
  id: number
  issue: number
  recipient: number
  message: string
  is_read: boolean
  created_at: string
}
