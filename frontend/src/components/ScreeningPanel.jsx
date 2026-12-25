import { useState } from 'react'
import { api } from '../api/client.js'
import useFetch from '../hooks/useFetch.js'
import ErrorBanner from './ErrorBanner.jsx'
import ScreeningConsole from './ScreeningConsole.jsx'
import ScreeningReview from './ScreeningReview.jsx'

export default function ScreeningPanel({ applicationId, status, reloadApplication }) {
  const list = useFetch(() => api.get(`/applications/${applicationId}/screening-calls`), [applicationId, status])
  const latestId = list.data?.[0]?.id
  const call = useFetch(() => (latestId ? api.get(`/screening-calls/${latestId}`) : Promise.resolve(null)), [latestId, status])
  const [error, setError] = useState('')

  const refresh = async () => { await call.reload(true); await list.reload(true); await reloadApplication() }
  const retry = async () => {
    setError('')
    try { await api.post(`/applications/${applicationId}/screening-calls`); await refresh() } catch (e) { setError(e.message) }
  }

  if (!list.data?.length && status !== 'APPROVED_FOR_SCREENING') return null
  const c = call.data
  return (
    <section className="card space-y-4">
      <h2 className="h2">Screening call</h2>
      <ErrorBanner message={error || list.error || call.error} />
      {status === 'APPROVED_FOR_SCREENING' && (
        <div><p className="text-sm text-slate-600">The last attempt ended without a result.</p><button className="btn-primary mt-2" onClick={retry}>Start a new attempt</button></div>)}
      {c && status === 'SCREENING_PENDING' && <ScreeningConsole call={c} reload={refresh} />}
      {c && c.call_status === 'COMPLETED' && <ScreeningReview call={c} applicationId={applicationId} status={status} reload={refresh} />}
    </section>
  )
}
