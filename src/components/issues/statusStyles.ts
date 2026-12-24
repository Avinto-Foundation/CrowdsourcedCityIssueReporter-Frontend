import type { IssueStatus } from '../../lib/types'

/** Background and text colour of each status pill. */
export const STATUS_PILL: Record<IssueStatus, string> = {
  Submitted: 'bg-subtle text-ink',
  'Under Review': 'bg-iris-tint text-iris',
  Assigned: 'bg-iris-tint text-iris',
  'In Progress': 'bg-marigold-tint text-ink',
  Resolved: 'bg-leaf-tint text-leaf',
  Closed: 'bg-subtle text-muted',
}

/** Colour of the dot that marks each status, in pills and in the status steps. */
export const STATUS_DOT: Record<IssueStatus, string> = {
  Submitted: 'bg-muted',
  'Under Review': 'bg-iris',
  Assigned: 'bg-iris',
  'In Progress': 'bg-marigold',
  Resolved: 'bg-leaf',
  Closed: 'bg-line-strong',
}
