/**
 * What residents can do on a report: support it, comment, follow it and
 * flag it. Only Registered Users can; the backend refuses everyone else.
 */
import { apiFetch } from './api'
import { listAllPages } from './issues'
import type { FlagReason, IssueComment } from './types'

export interface VoteCounts {
  upvote_count: number
  downvote_count: number
}

/** Support (upvote) a report. Also switches an earlier downvote to support. */
export function supportIssue(issueId: number): Promise<VoteCounts> {
  return apiFetch(`/issues/${issueId}/vote/`, { method: 'POST', body: { vote_type: 'Up' } })
}

/** Take back a vote. */
export async function removeVote(issueId: number): Promise<void> {
  await apiFetch(`/issues/${issueId}/unvote/`, { method: 'DELETE' })
}

/** Every visible comment on a report, oldest first. */
export function listComments(issueId: number, signal?: AbortSignal): Promise<IssueComment[]> {
  return listAllPages(`/issues/${issueId}/comments/`, {}, signal)
}

export function addComment(issueId: number, content: string): Promise<IssueComment> {
  return apiFetch(`/issues/${issueId}/comments/`, { method: 'POST', body: { content } })
}

/** Change one of the user's own comments. */
export function editComment(commentId: number, content: string): Promise<IssueComment> {
  return apiFetch(`/issues/comments/${commentId}/`, { method: 'PATCH', body: { content } })
}

/** Delete one of the user's own comments. */
export async function deleteComment(commentId: number): Promise<void> {
  await apiFetch(`/issues/comments/${commentId}/`, { method: 'DELETE' })
}

/** Follow a report, to be notified when it changes. */
export async function followIssue(issueId: number): Promise<void> {
  await apiFetch(`/issues/${issueId}/subscribe/`, { method: 'POST' })
}

export async function unfollowIssue(issueId: number): Promise<void> {
  await apiFetch(`/issues/${issueId}/unsubscribe/`, { method: 'DELETE' })
}

/** Ask administrators to review a report. Each user can flag a report once. */
export async function flagIssue(issueId: number, reason: FlagReason, details: string): Promise<void> {
  await apiFetch(`/issues/${issueId}/flag/`, { method: 'POST', body: { reason, details } })
}

/** Ask for a resolved report to be reopened. Only its reporter can, within 7 days of resolution. */
export async function requestReopen(issueId: number, reason: string): Promise<void> {
  await apiFetch(`/issues/${issueId}/reopen/`, { method: 'POST', body: { reason } })
}

/** Rate how well a resolved or closed report was fixed. Only its reporter can, once. */
export async function giveFeedback(issueId: number, rating: number, comment: string): Promise<void> {
  await apiFetch(`/issues/${issueId}/feedback/`, { method: 'POST', body: { rating, comment } })
}
