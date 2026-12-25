import { useState } from 'react'
import { api } from '../api/client.js'
import DecisionModal from './DecisionModal.jsx'

export default function ScreeningReview({ call, applicationId, status, reload }) {
  const [showTranscript, setShowTranscript] = useState(false)
  const [modal, setModal] = useState(null)
  const decide = (decision) => (extra) => api.post(`/applications/${applicationId}/approve-screening-result`, { decision, comment: extra.comment }).then(() => reload())
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Screening attempt {call.attempt_number}, completed</p>
        {status === 'SCREENING_COMPLETED_HR_REVIEW' && (
          <div className="flex gap-2"><button className="btn-primary" onClick={() => setModal('approve')}>Approve for interview</button>
            <button className="btn-danger" onClick={() => setModal('reject')}>Reject</button></div>)}
      </div>
      <div><h3 className="text-sm font-semibold">AI summary</h3><p className="mt-1 whitespace-pre-wrap text-sm">{call.summary}</p></div>
      {call.unresolved_questions.length > 0 && (
        <div className="rounded-md bg-amber-50 p-3 text-sm text-amber-900"><strong>Not answered clearly:</strong>
          <ul className="list-disc pl-5">{call.unresolved_questions.map((q, i) => <li key={i}>{q}</li>)}</ul></div>)}
      <div><h3 className="text-sm font-semibold">Questions and answers</h3>
        <dl className="mt-2 space-y-3 text-sm">{call.responses.map((r) => (
          <div key={r.question_order}><dt className="font-medium">{r.question_text_snapshot}</dt><dd className="text-slate-700">{r.answer_text || <em className="text-slate-500">{r.answer_status === 'DECLINED' ? 'Declined' : 'No answer'}</em>}</dd></div>))}</dl></div>
      <button className="btn-secondary" onClick={() => setShowTranscript(!showTranscript)}>{showTranscript ? 'Hide' : 'Show'} full transcript</button>
      {showTranscript && <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-md bg-paper p-3 text-xs">{call.transcript_text}</pre>}
      {modal === 'approve' && <DecisionModal title="Approve for interview" confirmLabel="Approve for interview" onSubmit={decide('APPROVE')} onClose={() => setModal(null)} />}
      {modal === 'reject' && <DecisionModal title="Reject candidate" confirmLabel="Reject candidate" reject onSubmit={decide('REJECT')} onClose={() => setModal(null)} />}
    </div>
  )
}
