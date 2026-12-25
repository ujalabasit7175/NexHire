
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client.js'
import DecisionModal from '../components/DecisionModal.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import ScorePanel from '../components/ScorePanel.jsx'
import ScreeningPanel from '../components/ScreeningPanel.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import Timeline from '../components/Timeline.jsx'
import useFetch from '../hooks/useFetch.js'

const TERMINAL = ['REJECTED', 'CLOSED', 'WITHDRAWN']

export default function ApplicationPage() {
  const { applicationId } = useParams()

  const { data: a, error, loading, reload } = useFetch(
    () => api.get(`/applications/${applicationId}`),
    [applicationId],
  )

  const [modal, setModal] = useState(false)

  if (loading && !a) {
    return <p className="text-sm text-muted">Loading candidate profile...</p>
  }

  if (error && !a) return <ErrorBanner message={error} />

  const refresh = () => reload(true)
  const c = a.candidate

  const name = `${c.first_name || ''} ${c.last_name || ''}`.trim()
    || 'Unknown candidate'

  const initials = name === 'Unknown candidate'
    ? 'UC'
    : name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()

  return (
    <div className="space-y-6">

      <Link
        to={`/jobs/${a.job_id}`}
        className="inline-flex items-center gap-2 text-sm font-medium text-accent hover:underline"
      >
        ← Back to {a.job_title}
      </Link>

      <ErrorBanner message={error} />

      <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
        <div className="h-2 bg-accent" />

        <div className="flex flex-wrap items-start justify-between gap-5 p-6 md:p-8">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-xl font-bold text-accent">
              {initials}
            </div>

            <div className="min-w-0">
              <p className="text-xs font-bold tracking-widest text-accent">
                CANDIDATE PROFILE
              </p>

              <h2 className="mt-1 break-words text-2xl font-bold text-ink">
                {name}
              </h2>

              <p className="mt-1 break-all text-sm text-muted">
                {c.email || 'No email found'}
              </p>

              <p className="mt-1 text-sm text-muted">
                {c.phone_number || 'No phone number found'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={a.status} />

            {!TERMINAL.includes(a.status) && (
              <button
                className="btn-danger"
                onClick={() => setModal(true)}
              >
                Reject application
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 border-t border-line bg-paper/50 px-6 py-5 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted">Applied for</p>
            <p className="mt-1 font-semibold text-ink">
              {a.job_title}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted">Application ID</p>
            <p className="mt-1 font-semibold text-ink">
              {a.id}
            </p>
          </div>
        </div>
      </section>

      {a.status === 'REJECTED' && a.decision_reason && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <strong>Rejection reason:</strong> {a.decision_reason}
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">

        <div className="min-w-0 space-y-6">

          {/* AGENT 1: RESUME EVALUATION */}
          <section>
            <div className="mb-3">
              <p className="text-xs font-bold tracking-widest text-accent">
                AGENT 1
              </p>

              <h3 className="mt-1 text-lg font-bold text-ink">
                Resume evaluation
              </h3>

              <p className="mt-1 text-sm text-muted">
                Review the candidate's AI-generated score and supporting evidence.
              </p>
            </div>

            <ScorePanel application={a} reload={refresh} />
          </section>

          {/* AGENT 2: CANDIDATE SCREENING */}
          <section>
            <div className="mb-3">
              <p className="text-xs font-bold tracking-widest text-accent">
                AGENT 2
              </p>

              <h3 className="mt-1 text-lg font-bold text-ink">
                Candidate screening
              </h3>

              <p className="mt-1 text-sm text-muted">
                Review screening questions, responses and call progress.
              </p>
            </div>

            <ScreeningPanel
              applicationId={a.id}
              status={a.status}
              reloadApplication={refresh}
            />
          </section>

        </div>

        {/* APPLICATION TIMELINE */}
        <aside className="space-y-3">
          <div>
            <h3 className="font-bold text-ink">
              Application progress
            </h3>

            <p className="mt-1 text-xs text-muted">
              Track the candidate's recruitment journey.
            </p>
          </div>

          <Timeline applicationId={a.id} status={a.status} />
        </aside>

      </div>

      {modal && (
        <DecisionModal
          title="Reject candidate"
          confirmLabel="Reject candidate"
          reject
          onClose={() => setModal(false)}
          onSubmit={({ comment }) =>
            api.post(`/applications/${a.id}/terminate`, {
              outcome: 'REJECTED',
              comment,
            }).then(refresh)
          }
        />
      )}
    </div>
  )
}
