import { useState } from 'react'
import { api } from '../api/client.js'
import { RECOMMENDATION } from '../utils/format.js'
import DecisionModal from './DecisionModal.jsx'
import ErrorBanner from './ErrorBanner.jsx'
import ManualReviewForm from './ManualReviewForm.jsx'
import ScoreBadge from './ScoreBadge.jsx'

export default function ScorePanel({ application, reload }) {
  const { evaluation: ev, status, id } = application
  const [modal, setModal] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const decide = (decision) => (extra) => api.post(`/applications/${id}/approve-scoring`, { decision, ...extra }).then(() => reload())
  const rescore = async () => {
    setBusy(true); setError('')
    try { await api.post(`/applications/${id}/score`); await reload() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  if (status === 'NEEDS_MANUAL_REVIEW')
    return <section className="card"><h2 className="h2 mb-3">Manual review needed</h2><ManualReviewForm application={application} onDone={reload} /></section>

  if (!ev)
    return (
      <section className="card"><h2 className="h2">Resume score</h2>
        <p className="mt-2 text-sm text-slate-600">{status === 'RESUME_RECEIVED' ? 'Agent 1 is scoring this resume. If nothing appears after a minute, run scoring again.' : 'No score yet.'}</p>
        <div className="mt-3 space-y-2"><ErrorBanner message={error} />
          {status === 'RESUME_RECEIVED' && <button className="btn-secondary" disabled={busy} onClick={rescore}>Run scoring</button>}</div>
      </section>
    )

  return (
    <section className="card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4"><ScoreBadge score={ev.overall_score} size="lg" />
          <div><h2 className="h2">Resume score</h2><p className="text-xs text-slate-500">{RECOMMENDATION[ev.recommendation]} (scored by {ev.model_provider === 'mock' ? 'built-in keyword matcher' : 'AI model'})</p></div></div>
        {status === 'SCORED_HR_REVIEW' && (
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => setModal('approve')}>Approve for screening</button>
            <button className="btn-secondary" onClick={() => setModal('override')}>Approve with my score</button>
            <button className="btn-danger" onClick={() => setModal('reject')}>Reject</button>
          </div>)}
      </div>
      <ErrorBanner message={error} />
      <div className="space-y-3">
        {Object.entries(ev.criterion_scores).map(([name, s]) => (
          <div key={name}>
            <div className="flex justify-between text-sm"><span className="font-medium">{name}</span><span>{s.score} <span className="text-slate-500">(weight {s.weight}%)</span></span></div>
            <div className="mt-1 h-2 rounded bg-paper"><div className="h-2 rounded bg-accent" style={{ width: `${Math.min(100, s.score)}%` }} /></div>
            {(ev.evidence[name] || []).map((q, i) => <blockquote key={i} className="mt-2 border-l-2 border-line pl-3 text-sm text-slate-600">{q}</blockquote>)}
          </div>))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><h3 className="text-sm font-semibold">Strengths</h3>
          <ul className="mt-1 list-disc pl-5 text-sm">{ev.strengths.length ? ev.strengths.map((s, i) => <li key={i}>{s}</li>) : <li className="list-none text-slate-500">None found</li>}</ul></div>
        <div><h3 className="text-sm font-semibold">Missing or unclear</h3>
          <ul className="mt-1 list-disc pl-5 text-sm">{ev.missing_or_unclear_items.length ? ev.missing_or_unclear_items.map((s, i) => <li key={i}>{s}</li>) : <li className="list-none text-slate-500">Nothing flagged</li>}</ul></div>
      </div>
      {ev.parsing_warnings.length > 0 && <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-900"><strong>Check these:</strong><ul className="list-disc pl-5">{ev.parsing_warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></div>}
      {(status === 'SCORED_HR_REVIEW' || status === 'RESUME_RECEIVED') && <button className="btn-secondary" disabled={busy} onClick={rescore}>Score again</button>}

      {modal === 'approve' && <DecisionModal title="Approve for screening" confirmLabel="Approve and start screening" onSubmit={decide('APPROVE')} onClose={() => setModal(null)} />}
      {modal === 'override' && <DecisionModal title="Approve with your own score" confirmLabel="Approve and start screening" allowOverride onSubmit={decide('APPROVE')} onClose={() => setModal(null)} />}
      {modal === 'reject' && <DecisionModal title="Reject candidate" confirmLabel="Reject candidate" reject onSubmit={decide('REJECT')} onClose={() => setModal(null)} />}
    </section>
  )
}
