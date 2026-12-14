import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { api } from '../api'
import useTheme from '../hooks/useTheme'
import Icon, { SubjectIcon } from './Icon'
import LabReferenceDrawer from './LabReferenceDrawer'

const SIDEBAR_KEY = 'thaling_sidebar_collapsed'

const MODES_NAV = [
  { to: '/', label: 'Home', shortLabel: 'Home', icon: 'home', end: true },
  { to: '/study', label: 'Flashcards', shortLabel: 'Study', icon: 'cards' },
  { to: '/quiz', label: 'Practice Quiz', shortLabel: 'Quiz', icon: 'quiz' },
  { to: '/mock', label: 'Mock Exam', shortLabel: 'Mock', icon: 'clipboardCheck' },
]

const WORKSPACE_NAV = [
  { to: '/library', label: 'Library', shortLabel: 'Library', icon: 'library' },
  { to: '/add', label: 'Add Content', shortLabel: 'Add', icon: 'plus' },
  { to: '/stats', label: 'Stats & History', shortLabel: 'Stats', icon: 'chart' },
]

const MOBILE_NAV = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/study', label: 'Study', icon: 'cards' },
  { to: '/quiz', label: 'Quiz', icon: 'quiz' },
  { to: '/library', label: 'Library', icon: 'library' },
  { to: '/add', label: 'Add', icon: 'plus' },
  { to: '/stats', label: 'Stats', icon: 'chart' },
]

function readCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === '1'
  } catch {
    return false
  }
}

function Brand({ compact = false, showText = true }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div
        className={`relative flex shrink-0 items-center justify-center rounded-xl bg-brand text-on-brand shadow-xs ${
          compact ? 'size-8' : 'size-9'
        }`}
      >
        <Icon name="stethoscope" className={compact ? 'size-4' : 'size-5'} />
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-correct ring-2 ring-surface"
        />
      </div>
      {showText && (
        <div className="min-w-0">
          <p
            className={`truncate font-extrabold tracking-tight text-ink ${
              compact ? 'text-base leading-tight' : 'text-lg leading-tight'
            }`}
          >
            Thaling
          </p>
          <p
            className={`truncate font-bold uppercase text-brand-strong ${
              compact
                ? 'text-[10px] tracking-[0.12em]'
                : 'text-[10px] tracking-[0.16em]'
            }`}
          >
            {compact ? 'RN Reviewer' : 'RN Board Reviewer'}
          </p>
        </div>
      )}
    </div>
  )
}

export default function AppShell({ onLogout }) {
  const { theme, setTheme, toggle } = useTheme()
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [immersive, setImmersive] = useState(false)
  const [labsOpen, setLabsOpen] = useState(false)
  const [subjects, setSubjects] = useState([])

  const isDark = theme === 'dark'
  const themeLabel = isDark ? 'Switch to daylight mode' : 'Switch to late-night mode'

  useEffect(() => {
    let active = true

    function loadSubjects() {
      api('/subjects')
        .then((list) => {
          if (active && Array.isArray(list)) setSubjects(list)
        })
        .catch(() => {
          // subject list in sidebar is supplementary
        })
    }

    loadSubjects()
    window.addEventListener('thaling:subjects-changed', loadSubjects)
    return () => {
      active = false
      window.removeEventListener('thaling:subjects-changed', loadSubjects)
    }
  }, [])

  function toggleSidebar() {
    setCollapsed((current) => {
      const next = !current
      try {
        localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0')
      } catch {
        // storage unavailable
      }
      return next
    })
  }

  const desktopLink = ({ isActive }) =>
    `group flex items-center rounded-xl text-sm font-semibold transition min-h-[44px] ${
      collapsed ? 'justify-center px-2' : 'gap-3 px-3'
    } ${
      isActive
        ? 'bg-brand-soft text-brand-strong'
        : 'text-muted hover:bg-surface-2 hover:text-ink'
    }`

  const railLink = ({ isActive }) =>
    `flex min-h-[48px] w-full flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-semibold transition ${
      isActive
        ? 'bg-brand-soft text-brand-strong'
        : 'text-muted hover:bg-surface-2 hover:text-ink'
    }`

  const mobileTab = ({ isActive }) =>
    `flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-1.5 text-[10px] font-semibold transition sm:text-[11px] ${
      isActive ? 'text-brand-strong' : 'text-muted hover:text-ink'
    }`

  return (
    <div className="min-h-screen bg-app text-ink md:flex">
      {/* Desktop Collapsible Sidebar (>= 1024px) */}
      <aside
        className={`hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0 lg:flex-col lg:border-r lg:border-line lg:bg-surface lg:py-5 lg:transition-[width] lg:duration-200 ${
          collapsed ? 'lg:w-[76px] lg:px-2.5' : 'lg:w-64 lg:px-4'
        }`}
      >
        <div
          className={`flex items-center ${
            collapsed ? 'flex-col gap-3' : 'justify-between gap-2'
          }`}
        >
          <Link to="/" aria-label="Thaling Home" className="min-w-0">
            <Brand showText={!collapsed} />
          </Link>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink"
          >
            <Icon name="panelLeft" className="size-5" />
          </button>
        </div>

        <div className="mt-6 flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div>
            {!collapsed && (
              <p className="px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                Review Modes
              </p>
            )}
            <nav aria-label="Review modes" className="mt-2 flex flex-col gap-1">
              {MODES_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={collapsed ? item.label : undefined}
                  className={desktopLink}
                >
                  <Icon name={item.icon} className="size-5 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="mt-6">
            {!collapsed && (
              <p className="px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                Study Bank
              </p>
            )}
            <nav aria-label="Study bank" className="mt-2 flex flex-col gap-1">
              {WORKSPACE_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  className={desktopLink}
                >
                  <Icon name={item.icon} className="size-5 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              ))}
            </nav>
          </div>

          {!collapsed && (
            <div className="mt-6 min-h-0 flex-1">
              <div className="flex items-center justify-between px-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                  Subjects
                </p>
                <Link
                  to="/library?tab=subjects"
                  className="text-[11px] font-semibold text-brand-strong hover:underline"
                >
                  Manage
                </Link>
              </div>
              {subjects.length > 0 ? (
                <ul className="mt-2 max-h-44 space-y-0.5 overflow-y-auto pr-1">
                  {subjects.map((subject) => (
                    <li key={subject.id}>
                      <Link
                        to={`/library?subject=${subject.id}`}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs font-medium text-muted transition hover:bg-surface-2 hover:text-ink"
                      >
                        <SubjectIcon
                          subject={subject.name}
                          className="size-3.5 shrink-0 text-brand-strong/80"
                        />
                        <span className="truncate">{subject.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 px-3 text-xs text-muted">No subjects yet</p>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-1 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => setLabsOpen(true)}
            aria-label="Open normal lab values and vitals"
            title={collapsed ? 'Lab Values & Vitals' : undefined}
            className={`flex min-h-[44px] items-center rounded-xl text-sm font-semibold text-muted transition hover:bg-surface-2 hover:text-ink ${
              collapsed ? 'justify-center px-2' : 'gap-3 px-3'
            }`}
          >
            <Icon name="flask" className="size-5 shrink-0 text-brand-strong" />
            {!collapsed && <span className="truncate">Lab Values &amp; Vitals</span>}
          </button>
          <button
            type="button"
            onClick={toggle}
            aria-label={themeLabel}
            title={collapsed ? (isDark ? 'Daylight mode' : 'Late-night mode') : undefined}
            className={`flex min-h-[44px] items-center rounded-xl text-sm font-semibold text-muted transition hover:bg-surface-2 hover:text-ink ${
              collapsed ? 'justify-center px-2' : 'gap-3 px-3'
            }`}
          >
            <Icon name={isDark ? 'sun' : 'moon'} className="size-5 shrink-0" />
            {!collapsed && (
              <span className="truncate">{isDark ? 'Daylight mode' : 'Late-night mode'}</span>
            )}
          </button>
          <NavLink
            to="/settings"
            title={collapsed ? 'Settings' : undefined}
            className={desktopLink}
          >
            <Icon name="settings" className="size-5 shrink-0" />
            {!collapsed && <span className="truncate">Settings</span>}
          </NavLink>
        </div>
      </aside>

      {/* Tablet Slim Icon Rail (768px–1023px) */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-[76px] md:shrink-0 md:flex-col md:items-center md:border-r md:border-line md:bg-surface md:px-2 md:py-4 lg:hidden">
        <Link to="/" aria-label="Thaling Home" className="mb-4">
          <Brand compact showText={false} />
        </Link>

        <nav aria-label="Primary navigation" className="flex w-full flex-1 flex-col gap-1 overflow-y-auto">
          {[...MODES_NAV, ...WORKSPACE_NAV].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={railLink}
            >
              <Icon name={item.icon} className="size-5" />
              <span className="truncate">{item.shortLabel}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-3 flex w-full flex-col gap-1 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => setLabsOpen(true)}
            aria-label="Normal lab values and vitals"
            className="flex min-h-[44px] w-full items-center justify-center rounded-xl text-brand-strong transition hover:bg-surface-2"
          >
            <Icon name="flask" className="size-5" />
          </button>
          <button
            type="button"
            onClick={toggle}
            aria-label={themeLabel}
            className="flex min-h-[44px] w-full items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink"
          >
            <Icon name={isDark ? 'sun' : 'moon'} className="size-5" />
          </button>
          <NavLink
            to="/settings"
            aria-label="Settings"
            className={({ isActive }) =>
              `flex min-h-[44px] w-full items-center justify-center rounded-xl transition ${
                isActive
                  ? 'bg-brand-soft text-brand-strong'
                  : 'text-muted hover:bg-surface-2 hover:text-ink'
              }`
            }
          >
            <Icon name="settings" className="size-5" />
          </NavLink>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {/* Mobile Top Header (< 768px, hidden during active exam so QuizRunner owns top bar) */}
        {!immersive && (
          <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line bg-surface/90 px-3.5 py-2.5 backdrop-blur md:hidden">
            <Link to="/" className="min-w-0">
              <Brand compact />
            </Link>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => setLabsOpen(true)}
                aria-label="Open normal lab values"
                className="flex size-10 items-center justify-center rounded-xl text-brand-strong transition hover:bg-surface-2"
              >
                <Icon name="flask" className="size-5" />
              </button>
              <button
                type="button"
                onClick={toggle}
                aria-label={themeLabel}
                className="flex size-10 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                <Icon name={isDark ? 'sun' : 'moon'} className="size-5" />
              </button>
              <NavLink
                to="/settings"
                aria-label="Settings"
                className="flex size-10 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                <Icon name="settings" className="size-5" />
              </NavLink>
            </div>
          </header>
        )}

        <main
          className={
            immersive
              ? 'mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-0 md:px-6 md:py-7 lg:px-8 lg:py-8'
              : 'mx-auto w-full max-w-5xl flex-1 px-3.5 py-5 pb-28 sm:px-4 md:px-7 md:py-8 md:pb-10 lg:px-10 lg:py-10'
          }
        >
          <Outlet
            context={{
              theme,
              setTheme,
              onLogout,
              setImmersive,
              openLabs: () => setLabsOpen(true),
            }}
          />
        </main>
      </div>

      {/* Mobile Sticky Bottom Navigation (< 768px, hidden during active exam) */}
      {!immersive && (
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface/95 px-1.5 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          {MOBILE_NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={mobileTab}>
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-10 items-center justify-center rounded-full transition ${
                      isActive ? 'bg-brand-soft text-brand-strong' : ''
                    }`}
                  >
                    <Icon name={item.icon} className="size-5" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      )}

      <LabReferenceDrawer open={labsOpen} onClose={() => setLabsOpen(false)} />
    </div>
  )
}
