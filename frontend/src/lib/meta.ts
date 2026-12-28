import type { InterviewKind, InterviewOutcome, Priority, Status, WorkMode } from './types'

export const STATUS_LABEL: Record<Status, string> = {
  wishlist: 'Wishlist',
  applied: 'Applied',
  interviewing: 'Interviewing',
  offer: 'Offer',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
}

export const STATUS_HINT: Record<Status, string> = {
  wishlist: 'Roles you plan to apply for',
  applied: 'Waiting to hear back',
  interviewing: 'In the interview process',
  offer: 'Offers on the table',
  rejected: 'Closed by the company',
  withdrawn: 'Closed by you',
}

export const PRIORITY_LABEL: Record<Priority, string> = { low: 'Low', medium: 'Medium', high: 'High' }

export const WORK_MODE_LABEL: Record<WorkMode, string> = { remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site' }

export const INTERVIEW_KIND_LABEL: Record<InterviewKind, string> = {
  recruiter_screen: 'Recruiter screen',
  technical: 'Technical',
  take_home: 'Take-home',
  onsite: 'On-site',
  final: 'Final round',
  other: 'Other',
}

export const OUTCOME_LABEL: Record<InterviewOutcome, string> = {
  pending: 'Scheduled',
  passed: 'Passed',
  failed: 'Not passed',
  cancelled: 'Cancelled',
}

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'NGN', 'CAD', 'KES', 'ZAR', 'GHS', 'INR', 'AUD']
