import { STATUS, TONES } from '../utils/format.js'

export default function StatusBadge({ status }) {
  const [label, tone] = STATUS[status] || [status, 'slate']
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>{label}</span>
}
