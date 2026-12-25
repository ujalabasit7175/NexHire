
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import { RECOMMENDATION, STATUS, fmt } from '../utils/format.js'
import ScoreBadge from './ScoreBadge.jsx'
import StatusBadge from './StatusBadge.jsx'

export default function CandidateTable({ rows = [] }) {
  const [filter, setFilter] = useState('')
  const [loadingId, setLoadingId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const shown = filter
    ? rows.filter((r) => r.status === filter)
    : rows

  async function handleDecision(applicationId, decision) {
    const isApprove = decision === 'approve-screening'

    const confirmed = window.confirm(
      isApprove
        ? 'Approve this candidate and send the AI screening invitation email?'
        : 'Are you sure you want to reject this candidate?'
    )

    if (!confirmed) return

    setLoadingId(applicationId)
    setError('')
    setSuccess('')

    try {
      const result = await api.post(
        `/applications/${applicationId}/${decision}`
      )

      setSuccess(
        result?.message ||
        (isApprove
          ? 'Candidate approved and screening invitation sent.'
          : 'Candidate rejected successfully.')
      )

      // Reload the applications from the database.
      window.location.reload()
    } catch (err) {
      setError(err.message || 'The decision could not be saved.')
    } finally {
      setLoadingId(null)
    }
  }

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line p-5">
        <div>
          <h2 className="text-lg font-bold text-ink">
            Candidate applications
          </h2>
          <p className="mt-1 text-xs text-muted">
            Review AI evaluations and make hiring decisions
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-accent-soft px-3 py-2 text-xs font-semibold text-accent-dark">
            {rows.length} candidates
          </span>

          <select
            className="input w-auto min-w-36"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {Object.entries(STATUS).map(([key, [label]]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="mx-5 mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="mx-5 mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-2xl text-accent">
            ♙
          </div>
          <h3 className="mt-4 font-bold text-ink">
            No candidates found
          </h3>
          <p className="mt-2 text-sm text-muted">
            {rows.length === 0
              ? 'Upload resumes to start evaluating candidates.'
              : 'Try selecting a different status filter.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead className="bg-paper text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-5 py-4 font-semibold">Candidate</th>
                <th className="px-4 py-4 font-semibold">AI score</th>
                <th className="px-4 py-4 font-semibold">Application status</th>
                <th className="px-4 py-4 font-semibold">Approval</th>
                <th className="px-5 py-4 font-semibold">Applied date</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-line">
              {shown.map((r) => {
                const isLoading = loadingId === r.id
                const canApprove = r.status === 'SCORED_HR_REVIEW'
                const canReject = [
                  'SCORED_HR_REVIEW',
                  'NEEDS_MANUAL_REVIEW',
                ].includes(r.status)

                return (
                  <tr
                    key={r.id}
                    className="transition-colors hover:bg-purple-50/40"
                  >
                    <td className="px-5 py-4">
                      <Link
                        className="font-semibold text-ink transition hover:text-accent"
                        to={`/applications/${r.id}`}
                      >
                        {r.candidate_name}
                      </Link>
                      <p className="mt-1 text-xs text-muted">
                        {r.email || 'No email found'}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <ScoreBadge score={r.overall_score} />
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge status={r.status} />
                    </td>

                    <td className="px-4 py-4">
                      <div className="max-w-64 space-y-3">
                        <p className="text-xs leading-5 text-slate-600">
                          <span className="font-semibold text-ink">
                            AI recommendation:
                          </span>{' '}
                          {RECOMMENDATION[r.recommendation] || 'Pending evaluation'}
                        </p>

                        {canApprove || canReject ? (
                          <div className="flex flex-wrap gap-2">
                            {canApprove && (
                              <button
                                type="button"
                                disabled={isLoading}
                                onClick={() =>
                                  handleDecision(r.id, 'approve-screening')
                                }
                                className="rounded-lg bg-green-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {isLoading ? 'Processing...' : 'Approve'}
                              </button>
                            )}

                            {canReject && (
                              <button
                                type="button"
                                disabled={isLoading}
                                onClick={() =>
                                  handleDecision(r.id, 'reject')
                                }
                                className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {isLoading ? 'Processing...' : 'Reject'}
                              </button>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs font-semibold text-muted">
                            {r.status === 'SCREENING_PENDING'
                              ? 'Screening invitation sent'
                              : r.status === 'REJECTED'
                                ? 'Rejected by HR'
                                : r.status === 'NEEDS_MANUAL_REVIEW'
                                  ? 'Awaiting manual review'
                                  : 'No action required'}
                          </p>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-xs text-muted">
                      {fmt(r.applied_at)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {shown.length > 0 && (
        <div className="border-t border-line bg-paper/50 px-5 py-3">
          <p className="text-xs text-muted">
            Showing {shown.length} of {rows.length} applications
          </p>
        </div>
      )}
    </section>
  )
}
