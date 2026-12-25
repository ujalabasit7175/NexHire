
import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import SchedulingPanel from '../components/SchedulingPanel.jsx'

const ELIGIBLE_STATUSES = [
  'APPROVED_FOR_INTERVIEW',
  'INTERVIEW_PROPOSED',
  'INTERVIEW_SCHEDULED',
]

function getList(response, keys = []) {
  if (Array.isArray(response)) return response

  for (const key of keys) {
    if (Array.isArray(response?.[key])) return response[key]
  }

  return []
}

export default function FinalInterviewPage() {
  const [applications, setApplications] = useState([])
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadApplications = async () => {
    setLoading(true)
    setError('')

    try {
      const jobsResponse = await api.get('/jobs')
      const jobs = getList(jobsResponse, ['jobs', 'items'])

      const results = await Promise.all(
        jobs.map(async (job) => {
          const response = await api.get(`/jobs/${job.id}/applications`)
          const rows = getList(response, ['applications', 'items'])

          return rows.map((app) => ({
            ...app,
            status: app.status,
            candidate: {
              full_name: app.candidate_name || 'Candidate',
              email: app.email || '',
            },
            job: {
              title: app.job_title || job.title || 'Job position',
            },
          }))
        })
      )

      const eligible = results
        .flat()
        .filter((app) => ELIGIBLE_STATUSES.includes(app.status))

      setApplications(eligible)

      setSelected((current) =>
        current
          ? eligible.find((app) => app.id === current.id) || null
          : null
      )
    } catch (err) {
      setError(err.message || 'Could not load approved candidates.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadApplications()
  }, [])

  const ready = applications.filter(
    (app) => app.status !== 'INTERVIEW_SCHEDULED'
  ).length

  const scheduled = applications.filter(
    (app) => app.status === 'INTERVIEW_SCHEDULED'
  ).length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-accent">AGENT 3</p>
          <h2 className="mt-1 text-2xl font-bold text-ink">
            Final Interview Scheduling
          </h2>
          <p className="mt-2 text-sm text-muted">
            Manage interviewer availability and schedule final interviews.
          </p>
        </div>

        <button
          onClick={loadApplications}
          className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-ink"
        >
          Refresh candidates
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-white p-5">
          <p className="text-sm text-muted">Ready for scheduling</p>
          <p className="mt-2 text-3xl font-bold text-ink">{ready}</p>
        </div>

        <div className="rounded-xl border border-line bg-white p-5">
          <p className="text-sm text-muted">Interviews scheduled</p>
          <p className="mt-2 text-3xl font-bold text-ink">{scheduled}</p>
        </div>

        <div className="rounded-xl border border-line bg-white p-5">
          <p className="text-sm text-muted">Total candidates</p>
          <p className="mt-2 text-3xl font-bold text-ink">
            {applications.length}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-line bg-white p-8 text-center">
          Loading candidates...
        </div>
      ) : applications.length === 0 ? (
        <div className="rounded-xl border border-line bg-white p-10 text-center">
          <h3 className="text-lg font-semibold text-ink">
            No candidates ready for final interviews
          </h3>
          <p className="mt-2 text-sm text-muted">
            Candidates approved after AI Voice Screening will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          <section className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
              Approved candidates ({applications.length})
            </h3>

            {applications.map((app) => (
              <button
                key={app.id}
                onClick={() => setSelected(app)}
                className={`w-full rounded-xl border p-4 text-left ${
                  selected?.id === app.id
                    ? 'border-accent bg-accent-soft'
                    : 'border-line bg-white hover:border-accent/50'
                }`}
              >
                <p className="font-semibold text-ink">
                  {app.candidate.full_name}
                </p>
                <p className="mt-1 text-sm text-muted">{app.job.title}</p>
                <p className="mt-2 text-xs text-muted">
                  {app.status.replaceAll('_', ' ')}
                </p>
              </button>
            ))}
          </section>

          <section className="min-w-0 rounded-xl border border-line bg-white p-5">
            {selected ? (
              <>
                <h3 className="mb-4 text-xl font-bold text-ink">
                  {selected.candidate.full_name}
                </h3>

                <SchedulingPanel
                  key={selected.id}
                  application={selected}
                  reload={loadApplications}
                />
              </>
            ) : (
              <div className="flex min-h-64 items-center justify-center text-sm text-muted">
                Select a candidate to manage their final interview.
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
