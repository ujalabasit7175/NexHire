
import { useState } from 'react'
import { api } from '../api/client.js'
import useFetch from '../hooks/useFetch.js'
import { browserTz, fmt } from '../utils/format.js'
import AvailabilityForm from './AvailabilityForm.jsx'
import ErrorBanner from './ErrorBanner.jsx'

const ACTIVE = ['PROPOSED', 'APPROVED', 'SENT']
const INTERVIEWER_ROLES = ['HR', 'INTERVIEWER']

export default function SchedulingPanel({ application, reload }) {
  const { id, status, candidate } = application

  const cand = useFetch(
    () => api.get(`/applications/${id}/availability`),
    [id],
  )

  const interviewers = useFetch(
    () => api.get('/users'),
    [],
  )

  const schedules = useFetch(
    () => api.get(`/applications/${id}/schedules`),
    [id, status],
  )

  const [interviewerId, setInterviewerId] = useState('')
  const [duration, setDuration] = useState(45)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const iv = useFetch(
    () =>
      interviewerId
        ? api.get(`/interviewers/${interviewerId}/availability`)
        : Promise.resolve([]),
    [interviewerId],
  )

  const active = schedules.data?.find(
    (s) => ACTIVE.includes(s.status),
  )

  const availableInterviewers =
    interviewers.data?.filter((u) =>
      INTERVIEWER_ROLES.includes(u.role)
    ) || []

  const refresh = async () => {
    await schedules.reload(true)
    await cand.reload(true)
    await iv.reload(true)
    await reload()
  }

  const findMatchingTimes = async () => {
    if (!interviewerId) {
      setError('Please select an interviewer.')
      return
    }

    if (!cand.data?.length) {
      setError('No candidate availability has been submitted.')
      return
    }

    if (
      !iv.data?.some(
        (w) => w.availability_type === 'AVAILABLE',
      )
    ) {
      setError('Please add the interviewer\'s available time first.')
      return
    }

    if (!Number.isInteger(duration) || duration < 15 || duration > 240) {
      setError('Interview duration must be between 15 and 240 minutes.')
      return
    }

    setBusy(true)
    setError('')

    try {
      await api.post(`/applications/${id}/schedule/propose`, {
        interviewer_user_id: interviewerId,
        duration_minutes: duration,
        timezone: browserTz,
      })

      await refresh()
    } catch (e) {
      setError(
        e.message ||
        'Could not find and schedule a matching interview time.',
      )

      await schedules.reload(true)
    } finally {
      setBusy(false)
    }
  }

  const cancelProposal = async () => {
    if (!active) return

    setBusy(true)
    setError('')

    try {
      await api.post(`/schedules/${active.id}/cancel`)
      await refresh()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card space-y-5">
      <h2 className="h2">Interview scheduling</h2>

      <ErrorBanner
        message={error || cand.error || schedules.error || iv.error || interviewers.error}
      />

      {status === 'APPROVED_FOR_INTERVIEW' && !active && (
        <div className="space-y-6">

          {/* Candidate availability */}
          <div>
            <h3 className="font-semibold">
              Candidate availability
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Submitted by the candidate after completing the AI screening interview.
            </p>

            {cand.data?.length ? (
              <ul className="mt-3 space-y-2">
                {cand.data.map((w) => (
                  <li key={w.id} className="rounded-lg border p-3 text-sm">
                    {fmt(w.available_from, w.timezone)}
                    {' to '}
                    {fmt(w.available_to, w.timezone)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-red-600">
                No candidate availability has been saved.
              </p>
            )}
          </div>

          {/* Interviewer availability */}
          <div className="border-t border-line pt-5">
            <h3 className="font-semibold">
              Interviewer availability
            </h3>

            <label className="label mt-3" htmlFor="iv-select">
              Select interviewer
            </label>

            <select
              id="iv-select"
              className="input"
              value={interviewerId}
              onChange={(e) => setInterviewerId(e.target.value)}
              disabled={interviewers.loading}
            >
              <option value="">
                {interviewers.loading
                  ? 'Loading interviewers...'
                  : 'Choose interviewer...'}
              </option>

              {availableInterviewers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name || u.email} ({u.role})
                </option>
              ))}
            </select>

            {!interviewers.loading && availableInterviewers.length === 0 && (
              <p className="mt-2 text-sm text-amber-700">
                No active HR or interviewer accounts were returned.
              </p>
            )}

            {interviewerId && (
              <div className="mt-4 space-y-3">
                <h4 className="text-sm font-semibold">
                  Saved interviewer availability
                </h4>

                {iv.data?.length ? (
                  <ul className="space-y-2">
                    {iv.data.map((w) => (
                      <li key={w.id} className="rounded-lg border p-3 text-sm">
                        <strong>
                          {w.availability_type === 'AVAILABLE'
                            ? 'Available'
                            : 'Unavailable'}:
                        </strong>
                        <br />
                        {fmt(w.available_from, w.timezone)}
                        {' to '}
                        {fmt(w.available_to, w.timezone)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">
                    No upcoming availability entered yet.
                  </p>
                )}

                <div className="rounded-lg bg-slate-50 p-4">
                  <p className="mb-3 text-sm font-semibold">
                    Add interviewer availability
                  </p>

                  <AvailabilityForm
                    idPrefix="iv"
                    withType
                    onSubmit={async (w) => {
                      await api.post(
                        `/interviewers/${interviewerId}/availability`,
                        w,
                      )

                      await iv.reload(true)
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Duration and automatic scheduling */}
          <div className="border-t border-line pt-5">
            <label className="label" htmlFor="dur">
              Interview duration (minutes)
            </label>

            <input
              id="dur"
              type="number"
              min="15"
              max="240"
              step="15"
              className="input mt-2 w-32"
              value={duration}
              onChange={(e) => {
                setDuration(
                  e.target.value === ''
                    ? ''
                    : Number(e.target.value)
                )
              }}
            />

            <p className="mt-2 text-xs text-slate-500">
              Enter the required interview duration.
            </p>

            <button
              type="button"
              className="btn-primary mt-4"
              disabled={
                busy ||
                !interviewerId ||
                !cand.data?.length ||
                !iv.data?.some(
                  (w) => w.availability_type === 'AVAILABLE'
                ) ||
                !Number.isInteger(duration) ||
                duration < 15 ||
                duration > 240
              }
              onClick={findMatchingTimes}
            >
              {busy
                ? 'Finding a match and sending invitations...'
                : 'Find matching interview times'}
            </button>

            <p className="mt-2 text-xs text-slate-500">
              Agent 3 finds the earliest matching time, saves the
              interview and automatically emails both the candidate
              and HR.
            </p>
          </div>
        </div>
      )}

      {/* Confirmed interview */}
      {active?.status === 'SENT' && (
        <div className="space-y-4 border-t border-line pt-5">
          <div className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900">
            <h3 className="font-semibold">
              Interview successfully scheduled!
            </h3>

            <p className="mt-2">
              The matching time has been saved.
            </p>

            <p className="mt-2">
              Candidate: {candidate?.email}
            </p>

            <p className="mt-1">
              Interviewer: {active.interviewer_user_id}
            </p>

            <p className="mt-2">
              Invitation sent: {fmt(active.sent_at)}
            </p>

            <p className="mt-2 font-semibold">
              Meeting link:
            </p>

            {active.meeting_link ? (
              <a
                href={active.meeting_link}
                target="_blank"
                rel="noreferrer"
                className="break-all underline"
              >
                {active.meeting_link}
              </a>
            ) : (
              <p>No meeting link was generated.</p>
            )}
          </div>

          <h3 className="font-semibold">
            Scheduled interview time
          </h3>

          {active.slots
            ?.filter((s) => s.slot_status === 'SELECTED')
            .map((s) => (
              <div key={s.id} className="rounded-lg border border-line p-4 text-sm">
                <p className="font-semibold">
                  {fmt(s.start_at, active.timezone)}
                </p>
                <p>
                  Until {fmt(s.end_at, active.timezone)}
                </p>
              </div>
            ))}
        </div>
      )}

      {/* Any older proposed schedule */}
      {active?.status === 'PROPOSED' && (
        <div className="space-y-3 border-t border-line pt-5">
          <h3 className="font-semibold">
            A proposed schedule is awaiting confirmation
          </h3>

          <p className="text-sm text-slate-500">
            This proposal was created before automatic scheduling was enabled.
          </p>

          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={cancelProposal}
          >
            Cancel old proposal
          </button>
        </div>
      )}

      {active?.status === 'APPROVED' && (
        <p className="text-sm text-amber-700">
          The schedule has been approved but its email delivery is not yet marked as sent.
        </p>
      )}
    </section>
  )
}
