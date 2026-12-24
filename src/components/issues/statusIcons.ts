import { Archive, CircleCheck, HardHat, Search, Send, UserCheck, type LucideIcon } from 'lucide-react'

import type { IssueStatus } from '../../lib/types'

/** The icon for each status, used wherever a status is shown with an icon. */
export const STATUS_ICON: Record<IssueStatus, LucideIcon> = {
  Submitted: Send,
  'Under Review': Search,
  Assigned: UserCheck,
  'In Progress': HardHat,
  Resolved: CircleCheck,
  Closed: Archive,
}

/** Background and icon colour of the round status icon. */
export const STATUS_ICON_STYLE: Record<IssueStatus, string> = {
  Submitted: 'bg-subtle text-body',
  'Under Review': 'bg-iris-tint text-iris',
  Assigned: 'bg-iris-tint text-iris',
  'In Progress': 'bg-marigold-tint text-ink',
  Resolved: 'bg-leaf-tint text-leaf',
  Closed: 'bg-subtle text-muted',
}
