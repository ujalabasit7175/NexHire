import { useRef, useState } from 'react'
import { api } from '../api/client.js'
import ErrorBanner from './ErrorBanner.jsx'

const MAX_MB = 5

export default function ResumeUploader({ jobId, onUploaded }) {
  const input = useRef(null)
  const [files, setFiles] = useState([])
  const [progress, setProgress] = useState(null)
  const [results, setResults] = useState([])
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)

  const add = (list) => {
    const ok = [...list].filter((f) => /\.(pdf|docx)$/i.test(f.name) && f.size <= MAX_MB * 1024 * 1024)
    if (ok.length < list.length) setError(`Only PDF or DOCX files up to ${MAX_MB} MB are accepted; some files were skipped.`)
    else setError('')
    setFiles((prev) => [...prev, ...ok].slice(0, 20))
  }

  const upload = async () => {
    setError(''); setResults([]); setProgress(0)
    const form = new FormData()
    files.forEach((f) => form.append('files', f))
    try {
      const res = await api.upload(`/jobs/${jobId}/resumes`, form, setProgress)
      setResults(res.results); setFiles([]); onUploaded?.()
    } catch (e) { setError(e.message) } finally { setProgress(null) }
  }

  return (
    <section className="card">
      <h2 className="h2">Upload resumes</h2>
      <div
        className={`mt-3 cursor-pointer rounded-md border-2 border-dashed p-6 text-center text-sm ${drag ? 'border-accent bg-accent-soft' : 'border-line'}`}
        onClick={() => input.current?.click()} onKeyDown={(e) => e.key === 'Enter' && input.current?.click()} tabIndex={0} role="button"
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files) }}>
        Drop PDF or DOCX files here, or click to choose (up to 20 files, {MAX_MB} MB each)
        <input ref={input} type="file" multiple accept=".pdf,.docx" className="hidden" onChange={(e) => { add(e.target.files); e.target.value = '' }} />
      </div>
      {files.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {files.map((f, i) => (
            <li key={i} className="flex justify-between"><span className="truncate">{f.name}</span>
              <button className="text-slate-500 hover:text-red-700" onClick={() => setFiles(files.filter((_, j) => j !== i))}>Remove</button></li>
          ))}
        </ul>
      )}
      {progress !== null && (
        <div className="mt-3" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-2 rounded bg-paper"><div className="h-2 rounded bg-accent transition-all" style={{ width: `${progress}%` }} /></div>
          <p className="mt-1 text-xs text-slate-500">{progress < 100 ? `Uploading ${progress}%` : 'Processing...'}</p>
        </div>
      )}
      <div className="mt-3 space-y-2"><ErrorBanner message={error} />
        {results.map((r, i) => (
          <p key={i} className={`text-sm ${r.ok ? 'text-emerald-800' : 'text-red-800'}`}><strong>{r.filename}:</strong> {r.message}</p>
        ))}
      </div>
      <button className="btn-primary mt-3" disabled={!files.length || progress !== null} onClick={upload}>Upload {files.length || ''} {files.length === 1 ? 'resume' : 'resumes'}</button>
    </section>
  )
}
