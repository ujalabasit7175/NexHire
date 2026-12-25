import { useState } from 'react'
import { fmt } from '../utils/format.js'
import ErrorBanner from './ErrorBanner.jsx'
import Modal from './Modal.jsx'

/** Human approval #3: HR edits the e-mail, picks the slot, and only then is anything sent. */
export default function ConfirmInviteModal({ schedule, candidateEmail, onConfirm, onClose }) {
  const open = schedule.slots.filter((s) => s.slot_status === 'PROPOSED')
  const [slotId, setSlotId] = useState(open[0]?.id || '')
  const [subject, setSubject] = useState(schedule.email_subject || '')
  const [body, setBody] = useState(schedule.email_body || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async () => {
    setBusy(true); setError('')
    try { await onConfirm({ slot_id: slotId, email_subject: subject, email_body: body }); onClose() }
    catch (e) { setError(e.message); setBusy(false) }
  }
  return (
    <Modal title="Confirm and send invitation" onClose={onClose} wide>
      <div className="space-y-4">
        <div><span className="label">To</span><p className="text-sm">{candidateEmail}</p>
          <p className="text-xs text-slate-500">The invitation always goes to the candidate's address on file.</p></div>
        <div><label className="label" htmlFor="ci-slot">Time slot</label>
          <select id="ci-slot" className="input" value={slotId} onChange={(e) => setSlotId(e.target.value)}>
            {open.map((s) => <option key={s.id} value={s.id}>{fmt(s.start_at, schedule.timezone)} - {fmt(s.end_at, schedule.timezone)}</option>)}</select></div>
        <div><label className="label" htmlFor="ci-sub">Subject</label><input id="ci-sub" className="input" maxLength={300} value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
        <div><label className="label" htmlFor="ci-body">Message</label>
          <textarea id="ci-body" className="input font-mono" rows={11} maxLength={8000} value={body} onChange={(e) => setBody(e.target.value)} />
          <p className="mt-1 text-xs text-slate-500">{'{{SLOT}}'} and {'{{MEETING_LINK}}'} are filled in automatically when you send.</p></div>
        <ErrorBanner message={error} />
        <div className="flex justify-end gap-2"><button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy || !slotId || !subject.trim() || !body.trim()} onClick={submit}>Confirm and send invitation</button></div>
      </div>
    </Modal>
  )
}
