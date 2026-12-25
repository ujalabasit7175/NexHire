export default function WaveBars({ active }) {
  return (
    <div className="flex h-8 items-end gap-1" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <span key={i} className="wave-bar w-1 origin-bottom rounded bg-accent" style={{ height: '100%', transform: active ? undefined : 'scaleY(0.2)', animation: active ? `wave 0.9s ${i * 0.12}s infinite ease-in-out` : 'none' }} />
      ))}
    </div>
  )
}
