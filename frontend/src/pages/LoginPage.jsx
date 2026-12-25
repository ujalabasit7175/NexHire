
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import ErrorBanner from '../components/ErrorBanner.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/jobs" replace />

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')

    try {
      await login(email, password)
      navigate('/jobs')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-white">

      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-navy p-12 text-white lg:flex">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/10" />
        <div className="absolute -bottom-40 -left-24 h-96 w-96 rounded-full border border-white/10" />
        <div className="absolute right-20 top-1/3 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-xl font-bold">H</div>
          <div>
            <p className="text-xl font-bold">HireFlow</p>
            <p className="text-[10px] uppercase tracking-[2px] text-slate-400">AI Recruitment</p>
          </div>
        </div>

        <div className="relative z-10 max-w-lg">
          <p className="mb-4 text-xs font-bold tracking-[3px] text-purple-300">
            SMARTER RECRUITMENT STARTS HERE
          </p>
          <h1 className="text-5xl font-bold leading-tight">
            Find the right people.
            <span className="block text-purple-300">Build the right team.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-300">
            Let AI assist your hiring workflow, from resume evaluation to candidate screening and interview scheduling.
          </p>

          <div className="mt-10 space-y-4">
            {['AI-assisted resume evaluation', 'Structured candidate screening', 'Simplified interview coordination'].map((item) => (
              <div key={item} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-purple-300">✓</span>
                {item}
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          HireFlow · AI Recruitment Workspace
        </p>
      </div>

      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-md space-y-6">

          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-xl font-bold text-white">H</div>
              <div>
                <p className="text-xl font-bold text-ink">HireFlow</p>
                <p className="text-[10px] uppercase tracking-[2px] text-muted">AI Recruitment</p>
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold tracking-widest text-accent">WELCOME BACK</p>
            <h2 className="mt-2 text-3xl font-bold text-ink">Sign in to HireFlow</h2>
            <p className="mt-2 text-sm text-muted">
              Enter your account details to access your workspace.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              className="input"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="pw">Password</label>
            <input
              id="pw"
              type="password"
              autoComplete="current-password"
              required
              className="input"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <ErrorBanner message={error} />

          <button className="btn-primary w-full py-3" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign in'}
          </button>

          <p className="text-center text-xs text-muted">
            Secure access · HR Recruitment Team
          </p>
        </form>
      </div>
    </div>
  )
}
