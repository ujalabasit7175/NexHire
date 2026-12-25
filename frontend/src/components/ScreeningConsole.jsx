import { useEffect, useMemo, useState } from 'react'
import { api } from '../api/client.js'
import ErrorBanner from './ErrorBanner.jsx'
import WaveBars from './WaveBars.jsx'

/**
 * Simulated call console (prototype). The operator plays the candidate's answers into the form.
 * Nothing is stored until consent is recorded. Reading questions aloud uses the browser's own speech
 * synthesis (no audio leaves the device).
 */
export default function ScreeningConsole({ call, reload }) {
  const [speak, setSpeak] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const next = useMemo(() => call.responses.find((r) => r.answer_status === 'UNANSWERED'), [call])
  const done = call.responses.length - call.responses.filter((r) => r.answer_status === 'UNANSWERED').length

  useEffect(() => {
    if (!speak || !('speechSynthesis' in window)) return
    const text = call.consent_status === 'PENDING' ? call.greeting : next?.question_text_snapshot
    if (!text) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.onstart = () => setSpeaking(true); u.onend = () => setSpeaking(false); u.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(u)
    return () => window.speechSynthesis.cancel()
  }, [speak, call.consent_status, next?.question_order, call.greeting, next?.question_text_snapshot])

  const act = async (fn) => {
    setBusy(true); setError('')
    try { await fn(); await reload() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const consent = (granted) => act(() => api.post(`/screening-calls/${call.id}/consent`, { granted }))
  const save = (status) => act(async () => {
    await api.post(`/screening-calls/${call.id}/answers`, { question_order: next.question_order, answer_text: status === 'DECLINED' ? null : answer, answer_status: status })
    setAnswer('')
  })
  const finish = () => act(() => api.post(`/screening-calls/${call.id}/complete`))
  const end = (reason) => act(() => api.post(`/screening-calls/${call.id}/cancel`, { reason }))

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-md bg-ink p-4 text-white">
        <div><p className="text-sm font-medium">Simulated screening call, attempt {call.attempt_number}</p>
          <p className="text-xs text-slate-300">{call.consent_status === 'GRANTED' ? `${done} of ${call.responses.length} questions answered` : 'Waiting for consent'}</p></div>
        <div className="flex items-center gap-4"><WaveBars active={speaking} />
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} /> Read aloud</label></div>
      </div>
      <ErrorBanner message={error} />

      {call.consent_status === 'PENDING' && (
        <div className="space-y-3"><p className="rounded-md bg-paper p-3 text-sm">{call.greeting}</p>
          <div className="flex gap-2"><button className="btn-primary" disabled={busy} onClick={() => consent(true)}>Candidate consents</button>
            <button className="btn-secondary" disabled={busy} onClick={() => consent(false)}>Candidate declines</button></div>
          <p className="text-xs text-slate-500">If the candidate declines, no answers or transcript are stored and HR follows up by hand.</p></div>
      )}

      {call.consent_status === 'DECLINED' && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">The candidate declined recording. Nothing was stored. Contact them directly, or end this attempt.</p>}

      {call.consent_status === 'GRANTED' && (
        <>
          <ol className="space-y-2 text-sm">
            {call.responses.filter((r) => r.answer_status !== 'UNANSWERED').map((r) => (
              <li key={r.question_order} className="rounded-md border border-line p-3"><p className="font-medium">Agent: {r.question_text_snapshot}</p>
                <p className="mt-1 text-slate-700">Candidate: {r.answer_text || <em>{r.answer_status === 'DECLINED' ? 'Declined to answer' : 'No answer'}</em>}</p></li>))}
          </ol>
          {next ? (
            <div className="space-y-2"><p className="text-sm font-medium">Agent: {next.question_text_snapshot}</p>
              <label className="label" htmlFor="ans">Candidate's answer</label>
              <textarea id="ans" className="input" rows={3} maxLength={4000} value={answer} onChange={(e) => setAnswer(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary" disabled={busy || !answer.trim()} onClick={() => save('ANSWERED')}>Save answer</button>
                <button className="btn-secondary" disabled={busy || !answer.trim()} onClick={() => save('UNCLEAR')}>Save as unclear</button>
                <button className="btn-secondary" disabled={busy} onClick={() => save('DECLINED')}>Candidate declined this question</button></div></div>
          ) : <p className="text-sm text-slate-600">All questions asked.</p>}
          <button className="btn-primary" disabled={busy || done === 0} onClick={finish}>End call and write summary</button>
        </>
      )}

      <div className="flex gap-2 border-t border-line pt-3">
        <button className="btn-secondary" disabled={busy} onClick={() => end('NO_ANSWER')}>Mark no answer</button>
        <button className="btn-secondary" disabled={busy} onClick={() => end('CANCELLED')}>End this attempt</button>
      </div>
    </div>
  )
}
