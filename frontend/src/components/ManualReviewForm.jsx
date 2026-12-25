import { useState } from 'react'
import { api } from '../api/client.js'
import ErrorBanner from './ErrorBanner.jsx'

export default function ManualReviewForm({ application, onDone }) {
  const c = application.candidate
  const [f, setF] = useState({ first_name: c.first_name || '', last_name: c.last_name || '', email: c.email || '', phone_number: c.phone_number || '', resume_text: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('')
    try { await api.post(`/applications/${application.id}/manual-review`, { ...f, email: f.email || null }); onDone() }
    catch (err) { setError(err.message); setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-slate-600">{application.resume?.extraction_error || 'The resume could not be read automatically.'} Enter the details by hand, then scoring will start.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="mr-fn">First name</label><input id="mr-fn" className="input" value={f.first_name} onChange={set('first_name')} /></div>
        <div><label className="label" htmlFor="mr-ln">Last name</label><input id="mr-ln" className="input" value={f.last_name} onChange={set('last_name')} /></div>
        <div><label className="label" htmlFor="mr-em">Email</label><input id="mr-em" type="email" className="input" value={f.email} onChange={set('email')} /></div>
        <div><label className="label" htmlFor="mr-ph">Phone</label><input id="mr-ph" className="input" value={f.phone_number} onChange={set('phone_number')} /></div>
      </div>
      <div><label className="label" htmlFor="mr-tx">Resume text (paste the content, at least 80 characters)</label>
        <textarea id="mr-tx" className="input" rows={8} required minLength={80} value={f.resume_text} onChange={set('resume_text')} /></div>
      <ErrorBanner message={error} />
      <button className="btn-primary" disabled={busy}>Save and start scoring</button>
    </form>
  )
}
