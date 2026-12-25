export const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone

export const fmt = (iso, tz) =>
  iso ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: tz }).format(new Date(iso)) : '-'

// datetime-local value -> ISO string (interpreted in the browser's timezone)
export const localToIso = (v) => new Date(v).toISOString()

// Full class names so Tailwind can see them.
export const TONES = {
  slate: 'bg-slate-100 text-slate-700',
  blue: 'bg-sky-100 text-sky-800',
  amber: 'bg-amber-100 text-amber-800',
  green: 'bg-emerald-100 text-emerald-800',
  red: 'bg-red-100 text-red-800',
  teal: 'bg-accent-soft text-accent-dark',
}

export const STATUS = {
  RESUME_RECEIVED: ['Scoring in progress', 'blue'],
  NEEDS_MANUAL_REVIEW: ['Needs manual review', 'amber'],
  SCORED_HR_REVIEW: ['Scored, awaiting HR', 'amber'],
  APPROVED_FOR_SCREENING: ['Approved for screening', 'teal'],
  SCREENING_PENDING: ['Screening pending', 'blue'],
  SCREENING_COMPLETED_HR_REVIEW: ['Screened, awaiting HR', 'amber'],
  APPROVED_FOR_INTERVIEW: ['Approved for interview', 'teal'],
  INTERVIEW_PROPOSED: ['Interview proposed', 'blue'],
  INTERVIEW_SCHEDULED: ['Interview scheduled', 'green'],
  REJECTED: ['Rejected', 'red'],
  CLOSED: ['Closed', 'slate'],
  WITHDRAWN: ['Withdrawn', 'slate'],
}

export const RECOMMENDATION = {
  RECOMMEND_SCREENING_REVIEW: 'AI suggests: move to screening review',
  REQUEST_MANUAL_REVIEW: 'AI suggests: review manually',
  INSUFFICIENT_EVIDENCE: 'AI suggests: not enough evidence',
}

export const ACTIONS = {
  RESUME_UPLOADED: 'Resume uploaded', EXTRACTION_FAILED: 'Resume could not be read', MANUAL_DATA_ENTRY: 'Details entered manually',
  AGENT1_SCORED: 'Agent 1 scored the resume', AGENT1_FAILED: 'Agent 1 could not score the resume',
  HR_APPROVED_SCORING: 'HR approved for screening', HR_REJECTED_AT_SCORING: 'HR rejected after scoring',
  SCREENING_QUEUED: 'Agent 2 prepared the screening call', SCREENING_CONSENT_GRANTED: 'Candidate consented to recording',
  SCREENING_CONSENT_DECLINED: 'Candidate declined recording', SCREENING_COMPLETED: 'Agent 2 finished the screening',
  SCREENING_ATTEMPT_ENDED: 'Screening attempt ended', HR_APPROVED_SCREENING: 'HR approved for interview',
  HR_REJECTED_AT_SCREENING: 'HR rejected after screening', CANDIDATE_AVAILABILITY_ADDED: 'Candidate availability added',
  INTERVIEW_PROPOSED: 'Agent 3 proposed interview times', SCHEDULE_CANCELLED: 'Proposal cancelled',
  HR_APPROVED_INTERVIEW_INVITE: 'HR approved the invitation', INVITE_SENT: 'Invitation sent', INVITE_SEND_FAILED: 'Invitation failed to send',
  HR_REJECTED: 'HR rejected the candidate', HR_CLOSED: 'Application closed', HR_WITHDRAWN: 'Candidate withdrew',
}
