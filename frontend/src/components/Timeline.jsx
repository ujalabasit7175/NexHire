import { api } from '../api/client.js'
import useFetch from '../hooks/useFetch.js'
import { ACTIONS, STATUS, fmt } from '../utils/format.js'

/** Candidate journey: upload -> Agent 1 -> approval 1 -> screening -> approval 2 -> interview confirmation. */
export default function Timeline({ applicationId, status }) {
  const { data, error } = useFetch(() => api.get(`/applications/${applicationId}/audit-logs`), [applicationId, status])
  return (
    <section className="card">
      <h2 className="h2">Candidate journey</h2>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      <ol className="mt-4 space-y-4 border-l border-line pl-4">
        {(data || []).map((e) => (
          <li key={e.id} className="relative">
            <span className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ${e.actor_type === 'USER' ? 'bg-accent' : 'bg-slate-400'}`} />
            <p className="text-sm font-medium">{ACTIONS[e.action] || e.action.replaceAll('_', ' ').toLowerCase()}</p>
            <p className="text-xs text-slate-500">{e.actor_name || e.actor_type} · {fmt(e.created_at)}</p>
            {e.new_status && e.previous_status !== e.new_status && <p className="text-xs text-slate-500">{STATUS[e.new_status]?.[0] || e.new_status}</p>}
            {e.details?.override_score != null && <p className="text-xs">HR score: {e.details.override_score}</p>}
            {e.comments && <p className="mt-1 text-sm text-slate-700">{e.comments}</p>}
          </li>))}
      </ol>
    </section>
  )
}
