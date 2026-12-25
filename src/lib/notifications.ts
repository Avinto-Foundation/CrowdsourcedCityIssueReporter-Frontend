/**
 * The signed-in user's notifications: updates about reports they made,
 * follow or are assigned to.
 */
import { apiFetch } from './api'
import type { IssueNotification, Paginated } from './types'

/** Fired on window after notifications are marked read, so the header bell refreshes its count. */
export const NOTIFICATIONS_CHANGED = 'civic-valley:notifications-changed'

function announceChange() {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))
}

/** One page of notifications, newest first. */
export function listNotifications(page: number, signal?: AbortSignal): Promise<Paginated<IssueNotification>> {
  return apiFetch('/issues/notifications/', { query: { page }, signal })
}

export async function getUnreadCount(signal?: AbortSignal): Promise<number> {
  const data = await apiFetch<{ unread_count?: unknown }>('/issues/notifications/unread-count/', { signal })
  return typeof data?.unread_count === 'number' ? data.unread_count : 0
}

export async function markNotificationRead(notificationId: number): Promise<void> {
  await apiFetch(`/issues/notifications/${notificationId}/read/`, { method: 'PATCH', body: {} })
  announceChange()
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiFetch('/issues/notifications/read-all/', { method: 'PATCH' })
  announceChange()
}
