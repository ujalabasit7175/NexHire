
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client.js'
import ErrorBanner from '../components/ErrorBanner.jsx'

const DEFAULT_CRITERIA = [
  { criterion_name: 'Skills match', description: 'Coverage of required and preferred skills', weight: 40 },
  { criterion_name: 'Relevant experience', description: 'Years and relevance of professional experience', weight: 40 },
  { criterion_name: 'Projects and achievements', description: 'Evidence of delivered projects and outcomes', weight: 20 },
]

const split = (s) => s.split(',').map((x) => x.trim()).filter(Boolean)

function SectionHeading({ number, title, description }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-sm font-bold text-accent">
        {number}
      </div>
      <div>
        <h2 className="font-bold text-ink">{title}</h2>
        <p className="mt-1 text-xs text-muted">{description}</p>
      </div>
    </div>
  )
}

export default function JobFormPage() {
  const { jobId } = useParams()
  const navigate = useNavigate()

  const [f, setF] = useState({
    title: '',
    description: '',
    min_experience_years: '',
    location: '',
    work_mode: '',
    employment_type: '',
    status: 'DRAFT',
    assigned_interviewer_id: '',
    required: '',
    preferred: '',
    questions: '',
  })

  const [criteria, setCriteria] = useState(DEFAULT_CRITERIA)
  const [interviewers, setInterviewers] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loadingInterviewers, setLoadingInterviewers] = useState(true)

  useEffect(() => {
    let active = true

    const loadInterviewers = async () => {
      try {
        const users = await api.get('/users')

        if (active) {
          setInterviewers(
            users.filter((u) =>
              ['HR', 'INTERVIEWER'].includes(u.role)
            )
          )
        }
      } catch (e) {
        if (active) {
          setError(`Could not load interviewers: ${e.message}`)
        }
      } finally {
        if (active) {
          setLoadingInterviewers(false)
        }
      }
    }

    loadInterviewers()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!jobId) return

    let active = true

    api.get(`/jobs/${jobId}`)
      .then((j) => {
        if (!active) return

        setF({
          title: j.title,
          description: j.description,
          min_experience_years: j.min_experience_years ?? '',
          location: j.location || '',
          work_mode: j.work_mode || '',
          employment_type: j.employment_type || '',
          status: j.status,
          assigned_interviewer_id: j.assigned_interviewer_id || '',
          required: j.skills
            .filter((s) => s.skill_type === 'REQUIRED')
            .map((s) => s.skill_name)
            .join(', '),
          preferred: j.skills
            .filter((s) => s.skill_type === 'PREFERRED')
            .map((s) => s.skill_name)
            .join(', '),
          questions: j.questions
            .map((q) => q.question_text)
            .join('\n'),
        })

        setCriteria(
          j.criteria.map((c) => ({
            criterion_name: c.criterion_name,
            description: c.description || '',
            weight: Number(c.weight),
          }))
        )
      })
      .catch((e) => {
        if (active) setError(e.message)
      })

    return () => {
      active = false
    }
  }, [jobId])

  const set = (k) => (e) =>
    setF((previous) => ({
      ...previous,
      [k]: e.target.value,
    }))

  const total = criteria.reduce(
    (a, c) => a + Number(c.weight || 0),
    0
  )

  const validTotal = Math.abs(total - 100) < 0.01

  const setCrit = (i, k, v) => {
    setCriteria((previous) =>
      previous.map((c, j) =>
        j === i ? { ...c, [k]: v } : c
      )
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')

    if (!validTotal) {
      return setError(
        `Scoring weights must add up to 100 (now ${total}).`
      )
    }

    if (f.status === 'OPEN' && !f.assigned_interviewer_id) {
      return setError(
        'Please assign an interviewer before opening this job.'
      )
    }

    setBusy(true)

    const body = {
      title: f.title,
      description: f.description,
      status: f.status,
      min_experience_years:
        f.min_experience_years === ''
          ? null
          : Number(f.min_experience_years),
      location: f.location || null,
      work_mode: f.work_mode || null,
      employment_type: f.employment_type || null,
      assigned_interviewer_id:
        f.assigned_interviewer_id || null,
      skills: [
        ...split(f.required).map((s) => ({
          skill_name: s,
          skill_type: 'REQUIRED',
        })),
        ...split(f.preferred).map((s) => ({
          skill_name: s,
          skill_type: 'PREFERRED',
        })),
      ],
      criteria: criteria.map((c) => ({
        ...c,
        weight: Number(c.weight),
      })),
      questions: f.questions
        .split('\n')
        .map((q) => q.trim())
        .filter(Boolean)
        .map((q) => ({
          question_text: q,
        })),
    }

    try {
      const job = jobId
        ? await api.put(`/jobs/${jobId}`, body)
        : await api.post('/jobs', body)

      navigate(`/jobs/${job.id}`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className="mx-auto max-w-5xl space-y-6"
    >
      <div>
        <p className="text-xs font-bold tracking-widest text-accent">
          JOB MANAGEMENT
        </p>
        <h2 className="mt-2 text-2xl font-bold text-ink">
          {jobId ? 'Edit job position' : 'Create a new position'}
        </h2>
        <p className="mt-1 text-sm text-muted">
          Define the role, requirements and AI evaluation settings.
        </p>
      </div>

      <section className="card">
        <SectionHeading
          number="01"
          title="Basic information"
          description="Start with the essential details about this position."
        />

        <div className="space-y-4">
          <div>
            <label className="label" htmlFor="title">Job title *</label>
            <input
              id="title"
              className="input"
              required
              maxLength={255}
              placeholder="e.g. Junior AI / Machine Learning Engineer"
              value={f.title}
              onChange={set('title')}
            />
          </div>

          <div>
            <label className="label" htmlFor="desc">Job description *</label>
            <textarea
              id="desc"
              className="input"
              rows={5}
              required
              placeholder="Describe the role, responsibilities and what you're looking for..."
              value={f.description}
              onChange={set('description')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="loc">Location</label>
              <input
                id="loc"
                className="input"
                placeholder="e.g. Lahore, Pakistan"
                value={f.location}
                onChange={set('location')}
              />
            </div>

            <div>
              <label className="label" htmlFor="exp">Minimum experience (years)</label>
              <input
                id="exp"
                type="number"
                min="0"
                step="0.5"
                className="input"
                placeholder="e.g. 1"
                value={f.min_experience_years}
                onChange={set('min_experience_years')}
              />
            </div>

            <div>
              <label className="label" htmlFor="wm">Work mode</label>
              <select id="wm" className="input" value={f.work_mode} onChange={set('work_mode')}>
                <option value="">Select work mode</option>
                <option value="ONSITE">Onsite</option>
                <option value="HYBRID">Hybrid</option>
                <option value="REMOTE">Remote</option>
              </select>
            </div>

            <div>
              <label className="label" htmlFor="et">Employment type</label>
              <select id="et" className="input" value={f.employment_type} onChange={set('employment_type')}>
                <option value="">Select employment type</option>
                <option value="FULL_TIME">Full time</option>
                <option value="PART_TIME">Part time</option>
                <option value="CONTRACT">Contract</option>
                <option value="INTERNSHIP">Internship</option>
                <option value="TEMPORARY">Temporary</option>
              </select>
            </div>

            <div>
              <label className="label" htmlFor="st">Position status</label>
              <select id="st" className="input" value={f.status} onChange={set('status')}>
                <option value="DRAFT">Draft</option>
                <option value="OPEN">Open (accepts resumes)</option>
                <option value="CLOSED">Closed</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <SectionHeading
          number="02"
          title="Assign interviewer"
          description="Choose who will conduct the final interviews for this position."
        />

        <div>
          <label className="label" htmlFor="assigned_interviewer_id">
            Assigned interviewer
          </label>

          <select
            id="assigned_interviewer_id"
            className="input"
            value={f.assigned_interviewer_id}
            onChange={set('assigned_interviewer_id')}
            disabled={loadingInterviewers}
          >
            <option value="">
              {loadingInterviewers ? 'Loading interviewers...' : 'Choose an interviewer'}
            </option>

            {interviewers.map((person) => (
              <option key={person.id} value={person.id}>
                {person.full_name} ({person.role})
              </option>
            ))}
          </select>

          <p className="mt-2 text-xs text-muted">
            Agent 3 will use this interviewer's saved availability
            when finding matching interview times. You won't need
            to select an interviewer separately for every candidate.
          </p>

          {f.status === 'OPEN' && !f.assigned_interviewer_id && (
            <p className="mt-2 text-sm text-red-600">
              An interviewer is required before this position can be opened.
            </p>
          )}
        </div>
      </section>

      <section className="card">
        <SectionHeading
          number="03"
          title="Skills and requirements"
          description="Tell Agent 1 which skills to look for in submitted resumes."
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="req">Required skills</label>
            <textarea id="req" className="input" rows={4} placeholder="Python, Machine Learning, SQL, TensorFlow..." value={f.required} onChange={set('required')} />
            <p className="mt-2 text-xs text-muted">Separate each skill with a comma.</p>
          </div>

          <div>
            <label className="label" htmlFor="pref">Preferred skills</label>
            <textarea id="pref" className="input" rows={4} placeholder="OpenCV, NLP, FastAPI, Docker..." value={f.preferred} onChange={set('preferred')} />
            <p className="mt-2 text-xs text-muted">Additional skills that strengthen an application.</p>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <SectionHeading number="04" title="AI scoring rubric" description="Set how Agent 1 evaluates each candidate." />
          <div className={`rounded-lg px-3 py-2 text-sm font-bold ${validTotal ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
            {total} / 100
          </div>
        </div>

        <div className="space-y-3">
          {criteria.map((c, i) => (
            <div key={i} className="rounded-xl border border-line bg-paper/70 p-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
                <div>
                  <label className="label">Criterion name</label>
                  <input aria-label="Criterion name" className="input" required value={c.criterion_name} onChange={(e) => setCrit(i, 'criterion_name', e.target.value)} />
                </div>
                <div>
                  <label className="label">Weight (%)</label>
                  <input aria-label="Weight" className="input" type="number" min="0" max="100" step="0.5" value={c.weight} onChange={(e) => setCrit(i, 'weight', e.target.value)} />
                </div>
              </div>

              <div className="mt-3">
                <label className="label">What should the AI evaluate?</label>
                <input aria-label="Description" className="input" value={c.description} onChange={(e) => setCrit(i, 'description', e.target.value)} />
              </div>

              <button type="button" className="mt-3 text-xs font-semibold text-red-600 hover:text-red-800" disabled={criteria.length === 1} onClick={() => setCriteria(criteria.filter((_, j) => j !== i))}>
                Remove criterion
              </button>
            </div>
          ))}
        </div>

        <button type="button" className="btn-secondary mt-4" onClick={() => setCriteria([...criteria, { criterion_name: '', description: '', weight: 0 }])}>
          + Add criterion
        </button>

        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className={`h-full rounded-full transition-all ${validTotal ? 'bg-emerald-500' : 'bg-accent'}`} style={{ width: `${Math.min(total, 100)}%` }} />
        </div>

        <p className="mt-2 text-xs text-muted">
          All scoring weights must add up to exactly 100% before saving.
        </p>
      </section>

      <section className="card">
        <SectionHeading number="05" title="Screening questions" description="Add questions for Agent 2 to ask shortlisted candidates." />

        <label className="label" htmlFor="q">Your screening questions</label>
        <textarea
          id="q"
          className="input"
          rows={5}
          value={f.questions}
          onChange={set('questions')}
          placeholder={'Are you currently employed or studying?\nWhat is your notice period?\nWhat is your expected monthly salary?'}
        />

        <div className="mt-3 rounded-lg bg-accent-soft p-3 text-xs leading-5 text-accent-dark">
          Agent 2 can also ask about notice period, expected salary
          and employment or education gaps found in the resume.
        </div>
      </section>

      <ErrorBanner message={error} />

      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-5">
        <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>
          Cancel
        </button>

        <button className="btn-primary min-w-36" disabled={busy || loadingInterviewers}>
          {busy ? 'Saving...' : jobId ? 'Save changes' : 'Create position'}
        </button>
      </div>
    </form>
  )
}
