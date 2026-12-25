
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.js'
import ErrorBanner from '../components/ErrorBanner.jsx'
import useFetch from '../hooks/useFetch.js'

const JOB_TONE = {
  DRAFT: 'bg-slate-100 text-slate-600',
  OPEN: 'bg-emerald-50 text-emerald-700',
  CLOSED: 'bg-amber-50 text-amber-700',
  ARCHIVED: 'bg-slate-100 text-slate-500',
}

function StatCard({ label, value, color, description }) {
  return (
    <div className="rounded-xl border border-line bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted">{label}</p>
        <span className={`h-9 w-9 rounded-lg ${color} flex items-center justify-center text-lg`}>
          {label === 'Total positions' ? '▤' : label === 'Open positions' ? '↗' : label === 'Draft positions' ? '✎' : '✓'}
        </span>
      </div>
      <p className="mt-4 text-3xl font-bold text-ink">{value}</p>
      <p className="mt-1 text-xs text-muted">{description}</p>
    </div>
  )
}

export default function JobsPage() {
  const { data, error, loading } = useFetch(() => api.get('/jobs'), [])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('ALL')

  const jobs = data || []

  const stats = {
    total: jobs.length,
    open: jobs.filter((j) => j.status === 'OPEN').length,
    draft: jobs.filter((j) => j.status === 'DRAFT').length,
    closed: jobs.filter((j) => j.status === 'CLOSED').length,
  }

  const shown = useMemo(() => jobs.filter((job) => {
    const matchesSearch = job.title.toLowerCase().includes(search.toLowerCase()) ||
      (job.location || '').toLowerCase().includes(search.toLowerCase())
    const matchesFilter = filter === 'ALL' || job.status === filter
    return matchesSearch && matchesFilter
  }), [jobs, search, filter])

  return (
    <div className="space-y-7">

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-accent">RECRUITMENT OVERVIEW</p>
          <h2 className="mt-1 text-2xl font-bold text-ink">Job Positions</h2>
          <p className="mt-1 text-sm text-muted">
            Manage your openings and track incoming applications.
          </p>
        </div>

        <Link to="/jobs/new" className="btn-primary">
          <span className="text-lg">+</span>
          Create new position
        </Link>
      </div>

      <ErrorBanner message={error} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total positions" value={stats.total} color="bg-purple-50 text-accent" description="All job positions" />
        <StatCard label="Open positions" value={stats.open} color="bg-emerald-50 text-emerald-600" description="Accepting applications" />
        <StatCard label="Draft positions" value={stats.draft} color="bg-amber-50 text-amber-600" description="Not published yet" />
        <StatCard label="Closed positions" value={stats.closed} color="bg-slate-100 text-slate-600" description="No longer accepting resumes" />
      </div>

      <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line p-5">
          <div>
            <h3 className="font-bold text-ink">All positions</h3>
            <p className="mt-1 text-xs text-muted">
              {jobs.length} positions in your workspace
            </p>
          </div>

          <div className="flex w-full flex-wrap gap-3 sm:w-auto">
            <input
              className="input sm:w-56"
              placeholder="Search job title or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              className="input sm:w-36"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label="Filter positions"
            >
              <option value="ALL">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="DRAFT">Draft</option>
              <option value="CLOSED">Closed</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-muted">Loading positions...</div>
        ) : shown.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-2xl text-accent">
              ▤
            </div>
            <h3 className="mt-4 font-bold text-ink">
              {jobs.length === 0 ? 'No job positions yet' : 'No matching positions'}
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
              {jobs.length === 0
                ? 'Create your first job position, define its requirements, and start receiving resumes.'
                : 'Try changing your search or status filter.'}
            </p>
            {jobs.length === 0 && (
              <Link to="/jobs/new" className="btn-primary mt-5">
                Create your first position
              </Link>
            )}
          </div>
        ) : (
          <div className="divide-y divide-line">
            {shown.map((job) => (
              <Link
                key={job.id}
                to={`/jobs/${job.id}`}
                className="flex flex-wrap items-center justify-between gap-4 p-5 transition hover:bg-paper"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-lg font-bold text-accent">
                    {job.title?.charAt(0)?.toUpperCase() || 'J'}
                  </div>

                  <div className="min-w-0">
                    <h4 className="truncate font-semibold text-ink">{job.title}</h4>
                    <p className="mt-1 text-xs text-muted">
                      {[job.location, job.work_mode, job.employment_type]
                        .filter(Boolean)
                        .join(' · ') || 'No additional details'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${JOB_TONE[job.status] || JOB_TONE.DRAFT}`}>
                    {job.status}
                  </span>
                  <span className="text-lg text-muted">→</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
