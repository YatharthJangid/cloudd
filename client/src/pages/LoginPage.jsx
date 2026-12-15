import { ArrowRight, Check, LogIn, Pause, Play, ShieldCheck, Terminal } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { extractApiError } from '../api/client.js';
import { PulseOpsMark } from '../components/Layout.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const PIPELINE_PREVIEW_ROWS = [
  {
    id: 'INC-94A1',
    severity: 'P1',
    title: 'JWT Signature Verification Spike',
    service: 'auth-gateway',
    health: 'down',
    status: 'open',
    badgeClass: 'border-red-500/35 bg-red-500/10 text-red-400',
    dotClass: 'bg-red-400',
  },
  {
    id: 'INC-949E',
    severity: 'P2',
    title: 'Stripe Webhook Dead-Letter Queue Overflow',
    service: 'billing-worker',
    health: 'degraded',
    status: 'investigating',
    badgeClass: 'border-orange-500/35 bg-orange-500/10 text-orange-400',
    dotClass: 'bg-amber-400',
  },
  {
    id: 'INC-948C',
    severity: 'P2',
    title: 'Kafka Consumer Lag > 50k',
    service: 'telemetry-ingestor',
    health: 'degraded',
    status: 'mitigated',
    badgeClass: 'border-orange-500/35 bg-orange-500/10 text-orange-400',
    dotClass: 'bg-sky-400',
  },
];

export default function LoginPage() {
  const { isAuthenticated, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedRole, setCopiedRole] = useState('');
  const [loopPaused, setLoopPaused] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ name, email, password });
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  function applyDemoCredential(role, demoEmail) {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Password123!');
    setError('');
    setCopiedRole(role);
    setTimeout(() => {
      setCopiedRole((current) => (current === role ? '' : current));
    }, 1500);
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-hairline bg-canvas">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-2.5">
            <PulseOpsMark className="h-6 w-6 shrink-0" />
            <span className="text-sm font-semibold tracking-tight text-ink">PulseOps</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-[11px] uppercase tracking-wider text-muted sm:inline">
              Incident &amp; Runbook Triage
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-hairline bg-surface px-2 py-1 font-mono text-[11px] text-accent">
              Demo preview
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-8 lg:min-h-[calc(100vh-3.5rem)] lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)] lg:items-center lg:gap-12 lg:py-10">
        {/* Left column: Hero headline + Auth panel */}
        <section className="space-y-6">
          <div className="sre-enter-1 space-y-2.5">
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
              P1–P4 State Machine · Runbook Matching · MTTR
            </p>
            <h1 className="text-3xl font-medium tracking-[-0.035em] text-ink sm:text-4xl">
              Triage production outages without losing the signal.
            </h1>
            <p className="text-sm leading-6 text-muted">
              Enforce incident state transitions, bind runbooks automatically, and keep service health in sync.
            </p>
          </div>

          <div className="sre-enter-2 rounded-[var(--r-lg)] border border-hairline bg-surface p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-hairline pb-3">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  {mode === 'login' ? 'Sign in to console' : 'Create responder account'}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {mode === 'login'
                    ? 'Access the triage queue, services, and playbooks.'
                    : 'Register a responder operator account.'}
                </p>
              </div>
              <ShieldCheck className="h-4 w-4 shrink-0 text-accent" />
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-300"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="mb-1 block text-xs font-medium text-ink">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jane Doe"
                    className="h-11 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 text-sm text-ink placeholder-muted focus:border-accent focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-ink">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="responder@pulseops.dev"
                  className="h-11 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 font-mono text-xs text-ink placeholder-muted focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="mb-1 block text-xs font-medium text-ink">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 font-mono text-xs text-ink placeholder-muted focus:border-accent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="sre-btn-primary sre-arrow-shift flex h-11 w-full items-center justify-center gap-2 rounded-[var(--r-sm)] bg-accent px-4 text-xs font-semibold text-canvas disabled:opacity-50"
              >
                <span>
                  {submitting
                    ? 'Authenticating…'
                    : mode === 'login'
                      ? 'Open Triage Console'
                      : 'Create Responder Account'}
                </span>
                {!submitting && <ArrowRight className="sre-arrow h-3.5 w-3.5" />}
              </button>
            </form>

            <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3.5 text-xs text-muted">
              <span>{mode === 'login' ? 'New operator?' : 'Already provisioned?'}</span>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError('');
                }}
                className="min-h-11 px-1 font-medium text-accent underline underline-offset-4 hover:text-ink sm:min-h-8"
              >
                {mode === 'login' ? 'Register account' : 'Sign in'}
              </button>
            </div>
          </div>

          {mode === 'login' && (
            <aside className="sre-enter-3 rounded-[var(--r-md)] border border-hairline bg-surface p-3.5">
              <div className="flex items-center justify-between">
                <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                  Demo Credentials
                </h3>
                <span className="font-mono text-[10px] text-muted">Click to fill</span>
              </div>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {[
                  { role: 'Admin', email: 'admin@pulseops.dev' },
                  { role: 'Responder', email: 'responder@pulseops.dev' },
                ].map((cred) => (
                  <button
                    key={cred.role}
                    type="button"
                    onClick={() => applyDemoCredential(cred.role, cred.email)}
                    className="sre-btn-secondary flex min-h-11 items-center justify-between gap-2 rounded-[var(--r-sm)] border border-hairline bg-canvas px-2.5 py-2 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-ink">{cred.role}</p>
                      <p className="truncate font-mono text-[10px] text-muted">{cred.email}</p>
                      <p className="font-mono text-[10px] text-muted">Password123!</p>
                    </div>
                    {copiedRole === cred.role ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-accent" />
                    ) : (
                      <LogIn className="h-3.5 w-3.5 shrink-0 text-muted" />
                    )}
                  </button>
                ))}
              </div>
            </aside>
          )}
        </section>

        {/* Right column: Developer-tool app-frame + automated routing topology */}
        <section
          aria-label="PulseOps operational architecture preview"
          className={`sre-enter-frame rounded-[var(--r-lg)] border border-hairline bg-surface ${loopPaused ? 'sre-paused' : ''}`}
        >
          {/* Window header */}
          <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
            <div className="flex items-center gap-2">
              <Terminal className="h-3.5 w-3.5 text-accent" />
              <span className="font-mono text-[11px] font-medium text-ink">
                pulseops-triage-engine
              </span>
              <span className="hidden rounded-[var(--r-sm)] border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-muted sm:inline">
                mongodb · $facet
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLoopPaused((paused) => !paused)}
              aria-label={loopPaused ? 'Resume signal animation' : 'Pause signal animation'}
              className="sre-btn-secondary flex h-8 items-center gap-1.5 rounded-[var(--r-sm)] border border-hairline bg-canvas px-2.5 font-mono text-[10px] text-muted hover:text-ink"
            >
              {loopPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              <span>{loopPaused ? 'Paused' : 'Animating'}</span>
            </button>
          </div>

          {/* Pipeline diagram panel */}
          <div className="border-b border-hairline bg-canvas p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                Automated Alert Routing
              </span>
              <span className="font-mono text-[11px] tabular-nums text-accent">
                State Guard: Strict
              </span>
            </div>

            <div className="relative overflow-hidden rounded-[var(--r-md)] border border-hairline bg-surface p-4">
              <svg
                viewBox="0 0 560 132"
                fill="none"
                role="img"
                aria-label="Incident routing pipeline from alert ingest to severity router, runbook lookup, and service health sync"
                className="h-auto w-full"
              >
                {/* Base hairline rails */}
                <path d="M126 66 H204" stroke="rgba(227,226,218,0.16)" strokeWidth="1.5" />
                <path d="M332 66 C362 66 362 34 394 34" stroke="rgba(227,226,218,0.16)" strokeWidth="1.5" />
                <path d="M332 66 C362 66 362 98 394 98" stroke="rgba(227,226,218,0.16)" strokeWidth="1.5" />

                {/* Animated signal comets */}
                <path d="M126 66 H204" strokeWidth="2" strokeLinecap="round" className="stroke-accent sre-pulse-line" />
                <path d="M332 66 C362 66 362 34 394 34" strokeWidth="2" strokeLinecap="round" className="stroke-accent sre-pulse-line-delayed" />
                <path d="M332 66 C362 66 362 98 394 98" strokeWidth="2" strokeLinecap="round" className="stroke-accent sre-pulse-line-delayed" />

                {/* Node 1: Alert Ingest */}
                <rect x="8" y="42" width="118" height="48" rx="4" stroke="rgba(227,226,218,0.18)" className="fill-canvas"/>
                <text x="20" y="62" fontSize="11" fontWeight="600" fontFamily="Host Grotesk, sans-serif" className="fill-ink">Alert Ingest</text>
                <text x="20" y="78" fontSize="10" fontFamily="JetBrains Mono, monospace" className="fill-muted">POST /simulate</text>

                {/* Node 2: State Machine */}
                <rect x="204" y="42" width="128" height="48" rx="4" strokeOpacity="0.6" className="fill-canvas stroke-accent"/>
                <text x="216" y="62" fontSize="11" fontWeight="600" fontFamily="Host Grotesk, sans-serif" className="fill-ink">Triage Engine</text>
                <text x="216" y="78" fontSize="10" fontFamily="JetBrains Mono, monospace" className="fill-accent">OPEN → RESOLVED</text>

                {/* Node 3a: Runbook Match */}
                <rect x="394" y="10" width="158" height="48" rx="4" stroke="rgba(227,226,218,0.18)" className="fill-canvas"/>
                <text x="406" y="30" fontSize="11" fontWeight="600" fontFamily="Host Grotesk, sans-serif" className="fill-ink">Runbook Match</text>
                <text x="406" y="46" fontSize="10" fontFamily="JetBrains Mono, monospace" className="fill-muted">service + scope</text>

                {/* Node 3b: Health Sync */}
                <rect x="394" y="74" width="158" height="48" rx="4" stroke="rgba(227,226,218,0.18)" className="fill-canvas"/>
                <text x="406" y="94" fontSize="11" fontWeight="600" fontFamily="Host Grotesk, sans-serif" className="fill-ink">Service Health</text>
                <text x="406" y="110" fontSize="10" fontFamily="JetBrains Mono, monospace" className="fill-muted">down / degraded</text>
              </svg>
            </div>
          </div>

          {/* Sample queue snapshot */}
          <div className="p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                Active Queue Model
              </span>
              <span className="font-mono text-[11px] tabular-nums text-muted">
                Sample data
              </span>
            </div>
            <div className="divide-y divide-hairline rounded-[var(--r-md)] border border-hairline bg-canvas">
              {PIPELINE_PREVIEW_ROWS.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className={`rounded-[var(--r-sm)] border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${row.badgeClass}`}>
                      {row.severity}
                    </span>
                    <span className="hidden font-mono text-[11px] text-muted sm:inline">
                      {row.id}
                    </span>
                    <span className="truncate text-xs font-medium text-ink">
                      {row.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] text-muted">
                    <span>{row.service}</span>
                    <span className="inline-flex items-center gap-1.5 capitalize text-ink">
                      <span className={`h-1.5 w-1.5 rounded-full ${row.dotClass}`} />
                      {row.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom telemetry bar */}
          <div className="grid grid-cols-3 divide-x divide-hairline border-t border-hairline bg-canvas/60 font-mono text-[11px]">
            <div className="px-3.5 py-2.5">
              <span className="block text-[10px] uppercase tracking-wider text-muted">MTTR Facet</span>
              <span className="mt-0.5 block tabular-nums text-ink">46.5 min</span>
            </div>
            <div className="px-3.5 py-2.5">
              <span className="block text-[10px] uppercase tracking-wider text-muted">RBAC</span>
              <span className="mt-0.5 block text-ink">Admin / Resp</span>
            </div>
            <div className="px-3.5 py-2.5">
              <span className="block text-[10px] uppercase tracking-wider text-muted">Audit Trail</span>
              <span className="mt-0.5 block text-accent">Immutable</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
