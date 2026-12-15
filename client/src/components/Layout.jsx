import { LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import useDialog from '../hooks/useDialog.js';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', end: true },
  { to: '/incidents', label: 'Incidents' },
  { to: '/services', label: 'Services' },
  { to: '/runbooks', label: 'Runbooks' },
];

export function PulseOpsMark({ className = 'h-5 w-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.5"
        className="text-hairline-strong"
      />
      <path
        d="M5 12.5H8.2L10.3 7.5L13.4 16.5L15.7 11.2L16.9 12.5H19"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-accent"
      />
    </svg>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileNavRef = useDialog(() => setMobileNavOpen(false), mobileNavOpen);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-hairline bg-surface">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-6 px-4 sm:px-8">
          <div className="flex items-center gap-8">
            <NavLink to="/" className="flex items-center gap-2.5">
              <PulseOpsMark className="h-5 w-5 shrink-0" />
              <span className="text-sm font-semibold tracking-tight text-ink">PulseOps</span>
            </NavLink>

            <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `relative flex h-14 items-center px-3 text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:bg-accent'
                        : 'text-muted hover:text-ink'
                    }`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden items-center gap-4 md:flex">
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="text-ink">{user?.name || 'Responder'}</span>
              <span className="text-muted">/</span>
              <span className="text-muted">{user?.role || 'responder'}</span>
            </div>
            <button
              type="button"
              onClick={logout}
              className="sre-btn-secondary inline-flex h-8 items-center gap-1.5 rounded-[var(--r-sm)] border border-hairline bg-canvas px-2.5 text-xs font-medium text-muted hover:text-ink"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileNavOpen}
            className="sre-btn-secondary flex h-11 w-11 items-center justify-center rounded-[var(--r-sm)] border border-hairline bg-canvas text-ink md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Mobile full-height navigation sheet */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/75 md:hidden"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside
            ref={mobileNavRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="flex h-full w-full max-w-xs flex-col border-r border-hairline bg-surface"
          >
            <div className="flex h-14 items-center justify-between border-b border-hairline px-4">
              <div className="flex items-center gap-2.5">
                <PulseOpsMark className="h-5 w-5 shrink-0" />
                <span className="text-sm font-semibold tracking-tight text-ink">PulseOps</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-11 w-11 items-center justify-center rounded-[var(--r-sm)] text-muted hover:bg-canvas hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 divide-y divide-hairline px-4 py-2">
              {NAV_ITEMS.map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileNavOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-14 items-center justify-between text-sm font-medium transition-colors ${
                      isActive ? 'text-accent' : 'text-ink'
                    }`
                  }
                >
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
            <div className="border-t border-hairline p-4">
              <p className="mb-3 font-mono text-xs text-muted">
                {user?.name || 'Responder'} · {user?.role || 'responder'}
              </p>
              <button
                type="button"
                onClick={logout}
                className="sre-btn-secondary flex h-11 w-full items-center justify-center gap-2 rounded-[var(--r-sm)] border border-hairline bg-canvas text-xs font-medium text-ink"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
