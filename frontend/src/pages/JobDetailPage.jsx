
import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client.js'
import CandidateTable from '../components/CandidateTable.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import ResumeUploader from '../components/ResumeUploader.jsx'
import useFetch from '../hooks/useFetch.js'

const JOB_TONE = {
  OPEN: 'bg-emerald-50 text-emerald-700',
  DRAFT: 'bg-slate-100 text-slate-600',
  CLOSED: 'bg-amber-50 text-amber-700',
  ARCHIVED: 'bg-slate-100 text-slate-500',
}

export default function JobDetailPage() {
  const { jobId } = useParams()

  const job = useFetch(() => api.get(`/jobs/${jobId}`), [jobId])
  const apps = useFetch(() => api.get(`/jobs/${jobId}/applications`), [jobId])

  const scoring = apps.data?.some((a) => a.status === 'RESUME_RECEIVED')

  useEffect(() => {
    if (!scoring) return
    const t = setInterval(() => apps.reload(true), 4000)
    return () => clearInterval(t)
  }, [scoring, apps])

  if (job.loading) {
    return <p className="text-sm text-muted">Loading job details...</p>
  }

  if (job.error) return <ErrorBanner message={job.error} />

  const j = job.data
  const requiredSkills = j.skills.filter((s) => s.skill_type === 'REQUIRED')
  const preferredSkills = j.skills.filter((s) => s.skill_type === 'PREFERRED')

  return (
    <div className="space-y-7">

      <Link to="/jobs" className="inline-flex items-center gap-2 text-sm font-medium text-accent hover:underline">
        ← Back to job positions
      </Link>

      <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
        <div className="h-2 bg-accent" />

        <div className="p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-2xl font-bold text-accent">
                {j.title?.charAt(0)?.toUpperCase() || 'J'}
              </div>

              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${JOB_TONE[j.status] || JOB_TONE.DRAFT}`}>
                    {j.status}
                  </span>
                  <span className="text-xs text-muted">Job ID: {j.id}</span>
                </div>

                <h2 className="text-2xl font-bold text-ink">{j.title}</h2>

                <p className="mt-2 text-sm text-muted">
                  {[j.location, j.work_mode, j.employment_type]
                    .filter(Boolean).join(' · ') || 'No additional details'}
                </p>
              </div>
            </div>

            <Link to={`/jobs/${j.id}/edit`} className="btn-secondary">
              Edit position
            </Link>
          </div>

          <div className="mt-7 border-t border-line pt-6">
            <h3 className="font-bold text-ink">Job description</h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">
              {j.description}
            </p>
          </div>

          <div className="mt-6 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
            <div>
              <h3 className="mb-3 text-sm font-bold text-ink">Required skills</h3>
              <div className="flex flex-wrap gap-2">
                {requiredSkills.length ? requiredSkills.map((s) => (
                  <span key={s.id || s.skill_name} className="rounded-lg bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent-dark">
                    {s.skill_name}
                  </span>
                )) : <span className="text-sm text-muted">No required skills added</span>}
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-sm font-bold text-ink">Preferred skills</h3>
              <div className="flex flex-wrap gap-2">
                {preferredSkills.length ? preferredSkills.map((s) => (
                  <span key={s.id || s.skill_name} className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
                    {s.skill_name}
                  </span>
                )) : <span className="text-sm text-muted">No preferred skills added</span>}
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-4 border-t border-line pt-6 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted">Minimum experience</p>
              <p className="mt-1 font-semibold text-ink">
                {j.min_experience_years == null ? 'Not specified' : `${j.min_experience_years} years`}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">Work mode</p>
              <p className="mt-1 font-semibold text-ink">{j.work_mode || 'Not specified'}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Employment type</p>
              <p className="mt-1 font-semibold text-ink">{j.employment_type || 'Not specified'}</p>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4">
          <p className="text-xs font-bold tracking-widest text-accent">AGENT 1</p>
          <h3 className="mt-1 text-lg font-bold text-ink">Resume evaluation</h3>
          <p className="mt-1 text-sm text-muted">
            Upload candidate resumes for AI-assisted evaluation against this position.
          </p>
        </div>

        {j.status === 'OPEN' ? (
          <ResumeUploader jobId={j.id} onUploaded={() => apps.reload(true)} />
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
            This position is not open. Change its status to Open before uploading resumes.
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-widest text-accent">APPLICATIONS</p>
            <h3 className="mt-1 text-lg font-bold text-ink">Candidate evaluation results</h3>
            <p className="mt-1 text-sm text-muted">
              Review scores, recommendations and application progress.
            </p>
          </div>

          {scoring && (
            <span className="rounded-full bg-purple-50 px-3 py-2 text-xs font-semibold text-accent-dark">
              ◌ Scoring in progress
            </span>
          )}
        </div>

        <ErrorBanner message={apps.error} />
        <CandidateTable rows={apps.data || []} />
      </section>
    </div>
  )
}
