import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const Icon = ({ name, size = 19 }) => {
  const paths = {
    jobs: (
      <>
        <rect x="3" y="7" width="18" height="14" rx="2" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" />
      </>
    ),
    screening: (
      <>
        <path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" />
        <path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v3M8 21h8" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2M8 17h2" />
      </>
    ),
    arrow: (
      <>
        <path d="M10 17l5-5-5-5" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
      </>
    ),
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

const navigation = [
  { to: '/jobs', label: 'Job Positions', icon: 'jobs', end: true },
  { to: '/screening', label: 'AI Voice Screening', icon: 'screening' },
  { to: '/interviews', label: 'Interview Scheduling', icon: 'calendar' },
]

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const pageTitle = location.pathname.includes('/applications/')
    ? 'Candidate overview'
    : location.pathname.includes('/new')
      ? 'Create job position'
      : location.pathname.includes('/edit')
        ? 'Edit job position'
        : location.pathname === '/screening'
          ? 'AI Voice Screening'
          : location.pathname === '/interviews'
            ? 'Interview Scheduling'
            : location.pathname.includes('/jobs/')
              ? 'Job overview'
              : 'Job positions'

  const initials = (user?.full_name || 'HR')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper md:flex-row">

      {/* Sidebar */}
      <aside className="flex w-full shrink-0 flex-col bg-navy text-white md:min-h-screen md:w-64">

        {/* Brand */}
        <Link to="/jobs" className="flex items-center gap-3 border-b border-white/10 px-6 py-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-xl font-extrabold text-white shadow-lg shadow-emerald-950/30">
            H
          </div>

          <div>
            <p className="text-xl font-extrabold tracking-tight">NexHire</p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[2.5px] text-slate-400">
              AI Recruitment
            </p>
          </div>
        </Link>

        {/* Navigation */}
        <div className="px-4 py-7">
          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[2px] text-slate-500">
            Workspace
          </p>

          <nav className="flex gap-1 overflow-x-auto md:flex-col">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `group flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-accent text-white shadow-lg shadow-emerald-950/30'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
                <span className="ml-auto hidden opacity-60 md:block">
                  <Icon name="arrow" size={15} />
                </span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Bottom section */}
        <div className="mt-auto hidden p-4 md:block">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="mb-3 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.5)]" />
              <span className="text-xs font-semibold text-slate-300">
                System operational
              </span>
            </div>

            <p className="text-xs leading-5 text-slate-500">
              Your AI-assisted recruitment workspace is ready.
            </p>

            <div className="mt-4 border-t border-white/10 pt-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Platform
              </p>
              <p className="mt-1 text-xs font-medium text-slate-300">
                HireFlow Recruitment Suite
              </p>
            </div>
          </div>

          {/* User */}
          <div className="mt-5 flex items-center gap-3 border-t border-white/10 pt-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/10 text-sm font-bold text-emerald-300">
              {initials}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {user?.full_name}
              </p>
              <p className="mt-0.5 text-xs capitalize text-slate-500">
                {user?.role || 'User'}
              </p>
            </div>

            <button
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <Icon name="logout" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">

        {/* Header */}
        <header className="sticky top-0 z-20 flex min-h-[76px] items-center justify-between border-b border-line bg-paper/95 px-5 backdrop-blur-md md:px-9">
          <div>
            <p className="text-xs font-medium text-muted">
              Workspace <span className="mx-1 text-gold">/</span> {pageTitle}
            </p>

            <h1 className="mt-1 text-xl font-extrabold tracking-tight text-ink">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-bold text-ink">
                {user?.full_name}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                Recruitment Team
              </p>
            </div>

            <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-indigo-soft text-sm font-extrabold text-indigo shadow-sm">
              {initials}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="mx-auto w-full max-w-[1600px] flex-1 p-5 md:p-8">
          <Outlet />
        </main>

      </div>
    </div>
  )
}