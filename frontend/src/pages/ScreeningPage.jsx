
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import useFetch from '../hooks/useFetch.js'
import ErrorBanner from '../components/ErrorBanner.jsx'

function getStatusLabel(status) {
  if (!status) return 'Screening completed'

  return status
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

export default function ScreeningPage() {
  const [selectedJob, setSelectedJob] = useState('')

  // Fetch ALL existing job positions.
  const {
    data: jobsData,
    error: jobsError,
  } = useFetch(
    () => api.get('/jobs'),
    []
  )

  // Fetch every candidate with a completed screening call.
  const {
    data: queueData,
    error: queueError,
  } = useFetch(
    () => api.get('/screening-queue'),
    []
  )

  const jobs = Array.isArray(jobsData) ? jobsData : []
  const candidates = Array.isArray(queueData) ? queueData : []

  // Filter candidates using the selected job ID.
  const filteredCandidates = selectedJob
    ? candidates.filter(
        (candidate) => candidate.job_id === selectedJob
      )
    : []

  const selectedJobDetails = jobs.find(
    (job) => job.id === selectedJob
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">
          AI Voice Screening
        </h1>

        <p className="mt-1 text-sm text-muted">
          Review candidates who have completed their AI screening calls.
        </p>
      </div>

      <ErrorBanner message={jobsError || queueError} />

      <section className="card space-y-4">
        <div>
          <h2 className="text-lg font-bold text-ink">
            Select a job position
          </h2>

          <p className="mt-1 text-sm text-muted">
            Choose a job to view its candidates who attended screening calls.
          </p>
        </div>

        <select
          className="input w-full max-w-lg"
          value={selectedJob}
          onChange={(e) => setSelectedJob(e.target.value)}
        >
          <option value="">Choose a job position</option>

          {jobs.map((job) => (
            <option key={job.id} value={job.id}>
              {job.title}
            </option>
          ))}
        </select>

        {jobs.length === 0 && !jobsError && (
          <p className="text-sm text-muted">
            No job positions found.
          </p>
        )}
      </section>

      {selectedJob && (
        <section className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink">
                {selectedJobDetails?.title}
              </h2>

              <p className="mt-1 text-sm text-muted">
                Candidates who completed AI screening
              </p>
            </div>

            <span className="rounded-lg bg-accent-soft px-3 py-2 text-xs font-semibold text-accent-dark">
              {filteredCandidates.length} candidates
            </span>
          </div>

          {filteredCandidates.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              No candidates have completed screening for this job yet.
            </p>
          ) : (
            <div className="divide-y divide-line">
              {filteredCandidates.map((candidate) => {
                const applicationId =
                  candidate.application_id || candidate.id

                return (
                  <Link
                    key={applicationId}
                    to={`/applications/${applicationId}`}
                    state={{ fromScreening: true }}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-lg px-4 py-4 transition hover:bg-purple-50/50"
                  >
                    <div>
                      <h3 className="font-semibold text-ink">
                        {candidate.candidate_name}
                      </h3>

                      <p className="mt-1 text-sm text-muted">
                        {candidate.email || 'No email available'}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          candidate.status === 'REJECTED'
                            ? 'bg-red-50 text-red-700'
                            : candidate.status === 'APPROVED_FOR_INTERVIEW'
                              ? 'bg-green-50 text-green-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {getStatusLabel(candidate.status)}
                      </span>

                      <span className="text-sm font-semibold text-accent">
                        View details →
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
