import { useState } from 'react'
import { browserTz, localToIso } from '../utils/format.js'
import ErrorBanner from './ErrorBanner.jsx'

export default function AvailabilityForm({ onSubmit, withType = false, idPrefix }) {
  const [f, setF] = useState({ from: '', to: '', tz: browserTz, type: 'AVAILABLE' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      await onSubmit({ available_from: localToIso(f.from), available_to: localToIso(f.to), timezone: f.tz, ...(withType ? { availability_type: f.type } : {}) })
      setF({ ...f, from: '', to: '' })
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="mt-3 space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <div><label className="label" htmlFor={`${idPrefix}-from`}>From</label><input id={`${idPrefix}-from`} type="datetime-local" required className="input" value={f.from} onChange={set('from')} /></div>
        <div><label className="label" htmlFor={`${idPrefix}-to`}>To</label><input id={`${idPrefix}-to`} type="datetime-local" required className="input" value={f.to} onChange={set('to')} /></div>
      </div>
      {withType && (
        <select className="input" aria-label="Window type" value={f.type} onChange={set('type')}>
          <option value="AVAILABLE">Available</option><option value="UNAVAILABLE">Busy / unavailable</option></select>)}
      <p className="text-xs text-slate-500">Times are in your timezone ({f.tz}).</p>
      <ErrorBanner message={error} />
      <button className="btn-secondary" disabled={busy}>Add window</button>
    </form>
  )
}
