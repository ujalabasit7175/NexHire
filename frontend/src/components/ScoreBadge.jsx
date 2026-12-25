// Green > 80, yellow 60-79, red < 60 (per the specification)
export default function ScoreBadge({ score, size = 'sm' }) {
  if (score == null) return <span className="text-sm text-slate-400">-</span>
  const tone = score > 80 ? 'bg-emerald-100 text-emerald-800' : score >= 60 ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
  const sz = size === 'lg' ? 'px-4 py-2 text-2xl font-semibold' : 'px-2.5 py-0.5 text-sm font-medium'
  return <span className={`inline-block rounded-md ${sz} ${tone}`} aria-label={`Score ${score} out of 100`}>{Number(score).toFixed(1)}</span>
}
