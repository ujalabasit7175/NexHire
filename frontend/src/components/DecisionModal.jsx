import { useState } from 'react'
import ErrorBanner from './ErrorBanner.jsx'
import Modal from './Modal.jsx'

/** Generic HR decision dialog. `reject` requires a reason; `allowOverride` adds an optional score override note. */
export default function DecisionModal({ title, confirmLabel, reject = false, allowOverride = false, onSubmit, onClose }) {
  const [comment, setComment] = useState('')
  const [override, setOverride] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async () => {
    if (reject && !comment.trim()) return setError('Enter a reason for the rejection.')
    setBusy(true); setError('')
    try { await onSubmit({ comment: comment.trim() || null, override_score: override === '' ? null : Number(override) }); onClose() }
    catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-4">
        <div><label className="label" htmlFor="dm-comment">{reject ? 'Reason (required)' : 'Note (optional)'}</label>
          <textarea id="dm-comment" className="input" rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} /></div>
        {allowOverride && (
          <div><label className="label" htmlFor="dm-override">Your own score (optional, 0-100)</label>
            <input id="dm-override" className="input w-32" type="number" min="0" max="100" value={override} onChange={(e) => setOverride(e.target.value)} />
            <p className="mt-1 text-xs text-slate-500">Recorded in the audit trail next to the AI score; the AI score itself is never changed.</p></div>
        )}
        <ErrorBanner message={error} />
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className={reject ? 'btn-danger' : 'btn-primary'} disabled={busy} onClick={submit}>{confirmLabel}</button>
        </div>
      </div>
    </Modal>
  )
}
