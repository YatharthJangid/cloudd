import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, LoaderCircle, Plus, Server, X } from 'lucide-react';
import { extractApiError } from '../api/client.js';
import useDialog from '../hooks/useDialog.js';
import { createService, listServices } from '../api/services.js';
import { useAuth } from '../context/AuthContext.jsx';

const TIERS = ['tier-0', 'tier-1', 'tier-2', 'tier-3'];

const healthStyles = {
  healthy: { dot: 'bg-emerald-400', text: 'text-ink' },
  degraded: { dot: 'bg-amber-400', text: 'text-amber-300' },
  down: { dot: 'bg-red-400', text: 'text-red-300' },
};

function HealthBadge({ status }) {
  const styles = healthStyles[status] || healthStyles.healthy;
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-xs font-medium capitalize ${styles.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
      {status}
    </span>
  );
}

function ServiceModal({ onClose, onCreated }) {
  const dialogRef = useDialog(onClose);
  const [form, setForm] = useState({
    name: '',
    slug: '',
    ownerTeam: '',
    tier: 'tier-2',
    repoUrl: '',
    onCallEmail: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await createService(form);
      await onCreated();
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="add-service-title" className="w-full max-w-lg rounded-[var(--r-md)] border border-hairline bg-surface">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <div>
            <h2 id="add-service-title" className="text-sm font-semibold text-ink">Add service</h2>
            <p className="mt-0.5 text-xs text-muted">Register a service in the catalog.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="flex h-9 w-9 items-center justify-center rounded-[var(--r-sm)] text-muted hover:bg-canvas hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && <p role="alert" className="rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ink">Service name</span>
              <input required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 text-sm text-ink outline-none focus:border-accent" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ink">Slug</span>
              <input required value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value.toLowerCase().replace(/\s+/g, '-') })} placeholder="payments-api" className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 font-mono text-xs text-ink placeholder-muted outline-none focus:border-accent" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ink">Owner team</span>
              <input required value={form.ownerTeam} onChange={(event) => setForm({ ...form, ownerTeam: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 text-sm text-ink outline-none focus:border-accent" />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ink">Tier</span>
              <select value={form.tier} onChange={(event) => setForm({ ...form, tier: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-accent">
                {TIERS.map((tier) => <option key={tier}>{tier}</option>)}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-ink">Repository URL <span className="text-muted">(optional)</span></span>
              <input type="url" value={form.repoUrl} onChange={(event) => setForm({ ...form, repoUrl: event.target.value })} placeholder="https://github.com/org/repository" className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 text-sm text-ink placeholder-muted outline-none focus:border-accent" />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-ink">On-call email <span className="text-muted">(optional)</span></span>
              <input type="email" value={form.onCallEmail} onChange={(event) => setForm({ ...form, onCallEmail: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 text-sm text-ink outline-none focus:border-accent" />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-hairline pt-4">
            <button type="button" onClick={onClose} className="sre-btn-secondary min-h-10 rounded-[var(--r-sm)] border border-hairline bg-canvas px-4 py-1.5 text-xs font-medium text-ink">Cancel</button>
            <button type="submit" disabled={submitting} className="sre-btn-primary inline-flex min-h-10 items-center gap-2 rounded-[var(--r-sm)] bg-accent px-4 py-1.5 text-xs font-semibold text-canvas disabled:opacity-50">
              {submitting && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
              Add service
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function ServicesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const { services: result } = await listServices();
      setServices(result);
      setError('');
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  async function handleCreated() {
    setShowCreate(false);
    await loadServices();
  }

  const downCount = services.filter((service) => service.status === 'down').length;
  const degradedCount = services.filter((service) => service.status === 'degraded').length;
  const healthyCount = services.filter((service) => service.status === 'healthy').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.03em] text-ink">Service Catalog</h1>
          {!loading && !error && (
            <p className="mt-1 font-mono text-xs tabular-nums text-muted">
              {services.length} services · {downCount} down · {degradedCount} degraded · {healthyCount} healthy
            </p>
          )}
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setShowCreate(true)} className="sre-btn-primary inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-accent px-4 py-2 text-xs font-semibold text-canvas sm:min-h-9">
            <Plus className="h-3.5 w-3.5" />
            Add Service
          </button>
        )}
      </div>

      {error && <div role="alert" className="flex items-start justify-between gap-4 rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-300">
        <span>{error}</span>
        <button type="button" onClick={loadServices} className="shrink-0 font-medium text-red-200 underline underline-offset-2">Retry</button>
      </div>}

      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-2 font-mono text-xs text-muted">
          <LoaderCircle className="h-4 w-4 animate-spin text-accent" />
          Loading services…
        </div>
      ) : !error && services.length === 0 ? (
        <div className="rounded-[var(--r-md)] border border-dashed border-hairline bg-surface px-6 py-14 text-center">
          <Server className="mx-auto h-7 w-7 text-muted" />
          <h2 className="mt-3 text-sm font-medium text-ink">No services yet</h2>
          <p className="mt-1 text-xs text-muted">The service catalog is currently empty.</p>
          {isAdmin && <button type="button" onClick={() => setShowCreate(true)} className="mt-3 text-xs font-medium text-accent underline underline-offset-2 hover:text-ink">Add the first service</button>}
        </div>
      ) : !error && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map((service) => (
            <article key={service._id} className="flex flex-col justify-between overflow-hidden rounded-[var(--r-md)] border border-hairline bg-surface">
              <div className="flex items-start justify-between gap-4 px-5 py-4">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-medium text-ink">{service.name}</h2>
                  <p className="mt-0.5 truncate font-mono text-xs text-muted">{service.slug}</p>
                </div>
                <HealthBadge status={service.status} />
              </div>

              <dl className="divide-y divide-hairline border-t border-hairline bg-canvas/45 text-xs">
                <div className="flex items-center justify-between gap-4 px-5 py-2.5">
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">Criticality</dt>
                  <dd className="font-mono font-medium text-ink">{service.tier || 'tier-2'}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 px-5 py-2.5">
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">Owner</dt>
                  <dd className="truncate font-medium text-ink">{service.ownerTeam}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 px-5 py-2.5">
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted">On-call</dt>
                  <dd className="min-w-0 truncate font-mono text-ink">
                    {service.onCallEmail ? (
                      <a href={`mailto:${service.onCallEmail}`} className="hover:text-accent">
                        {service.onCallEmail}
                      </a>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </dd>
                </div>
              </dl>

              {service.repoUrl && (
                <div className="border-t border-hairline px-5 py-3">
                  <a
                    href={service.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${service.name} source repository`}
                    className="inline-flex items-center gap-1.5 font-mono text-xs text-accent hover:text-ink"
                  >
                    <span>Source repository</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {showCreate && <ServiceModal onClose={() => setShowCreate(false)} onCreated={handleCreated} />}
    </div>
  );
}
