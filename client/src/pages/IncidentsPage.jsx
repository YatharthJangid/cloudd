import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  LoaderCircle,
  Plus,
  Search,
  Send,
  X,
} from 'lucide-react';
import { extractApiError } from '../api/client.js';
import { severityStyles, statusDotStyles } from '../lib/incidentStyles.js';
import useDialog from '../hooks/useDialog.js';
import {
  addIncidentTimelineEntry,
  createIncident,
  getIncident,
  listIncidents,
  updateIncidentStatus,
} from '../api/incidents.js';
import { listRunbooks } from '../api/runbooks.js';
import { listServices } from '../api/services.js';

const PAGE_SIZE = 20;
const SEVERITIES = ['P1', 'P2', 'P3', 'P4'];
const STATUSES = ['OPEN', 'INVESTIGATING', 'MITIGATED', 'RESOLVED'];
const TRANSITIONS = {
  OPEN: ['INVESTIGATING', 'MITIGATED'],
  INVESTIGATING: ['MITIGATED', 'RESOLVED'],
  MITIGATED: ['RESOLVED', 'INVESTIGATING'],
  RESOLVED: ['INVESTIGATING'],
};

function getServiceName(service) {
  return typeof service === 'object' ? service?.name || 'Unknown service' : 'Unknown service';
}

function getAssigneeName(assignee) {
  return typeof assignee === 'object' ? assignee?.name || 'Unassigned' : 'Unassigned';
}

function getAge(date) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

function formatDate(date) {
  return new Date(date).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function SeverityBadge({ severity }) {
  return (
    <span className={`inline-flex rounded-[var(--r-sm)] border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${severityStyles[severity] || severityStyles.P4}`}>
      {severity}
    </span>
  );
}

function StatusPill({ status }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-ink">
      <span className={`h-1.5 w-1.5 rounded-full ${statusDotStyles[status] || 'bg-muted'}`} />
      {status?.toLowerCase().replace('_', ' ')}
    </span>
  );
}

function IncidentModal({ services, onClose, onCreated }) {
  const dialogRef = useDialog(onClose);
  const [form, setForm] = useState({
    title: '',
    description: '',
    serviceId: services[0]?._id || '',
    severity: 'P2',
    runbookId: '',
  });
  const [runbooks, setRunbooks] = useState([]);
  const [loadingRunbooks, setLoadingRunbooks] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!form.serviceId) {
      setRunbooks([]);
      return;
    }

    let active = true;
    setLoadingRunbooks(true);
    listRunbooks({ serviceId: form.serviceId })
      .then(({ runbooks: results }) => {
        if (active) setRunbooks(results);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err).message);
      })
      .finally(() => {
        if (active) setLoadingRunbooks(false);
      });

    return () => {
      active = false;
    };
  }, [form.serviceId]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        title: form.title,
        description: form.description,
        serviceId: form.serviceId,
        severity: form.severity,
        ...(form.runbookId ? { runbookId: form.runbookId } : {}),
      };
      await createIncident(payload);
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
      <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="new-incident-title" className="w-full max-w-xl rounded-[var(--r-md)] border border-hairline bg-surface">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <div>
            <h2 id="new-incident-title" className="text-sm font-semibold text-ink">New incident</h2>
            <p className="mt-0.5 text-xs text-muted">Declare an incident for the on-call rotation.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="flex h-9 w-9 items-center justify-center rounded-[var(--r-sm)] text-muted hover:bg-canvas hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && <p role="alert" className="rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink">Title</span>
            <input required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 text-sm text-ink outline-none focus:border-accent" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink">Description</span>
            <textarea required rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="w-full resize-y rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ink">Service</span>
              <select required value={form.serviceId} onChange={(event) => setForm({ ...form, serviceId: event.target.value, runbookId: '' })} className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 text-sm text-ink outline-none focus:border-accent">
                <option value="" disabled>Select a service</option>
                {services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ink">Severity</span>
              <select value={form.severity} onChange={(event) => setForm({ ...form, severity: event.target.value })} className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 font-mono text-xs text-ink outline-none focus:border-accent">
                {SEVERITIES.map((severity) => <option key={severity}>{severity}</option>)}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink">Runbook <span className="text-muted">(optional)</span></span>
            <select value={form.runbookId} onChange={(event) => setForm({ ...form, runbookId: event.target.value })} disabled={loadingRunbooks || !form.serviceId} className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 text-sm text-ink outline-none focus:border-accent disabled:opacity-60">
              <option value="">{loadingRunbooks ? 'Loading runbooks…' : 'No runbook linked'}</option>
              {runbooks.map((runbook) => <option key={runbook._id} value={runbook._id}>{runbook.title}</option>)}
            </select>
          </label>
          <div className="flex justify-end gap-2 border-t border-hairline pt-4">
            <button type="button" onClick={onClose} className="sre-btn-secondary min-h-10 rounded-[var(--r-sm)] border border-hairline bg-canvas px-4 py-1.5 text-xs font-medium text-ink">Cancel</button>
            <button type="submit" disabled={submitting || services.length === 0} className="sre-btn-primary inline-flex min-h-10 items-center gap-2 rounded-[var(--r-sm)] bg-accent px-4 py-1.5 text-xs font-semibold text-canvas disabled:opacity-50">
              {submitting && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
              Create incident
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function IncidentDrawer({ incident, onClose, onChanged }) {
  const dialogRef = useDialog(onClose);
  const [rootCause, setRootCause] = useState('');
  const [showResolve, setShowResolve] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    setRootCause('');
    setShowResolve(false);
    setNote('');
    setError('');
  }, [incident._id]);

  async function transitionTo(status) {
    setWorking(true);
    setError('');
    try {
      await updateIncidentStatus(incident._id, {
        status,
        ...(status === 'RESOLVED' ? { rootCause } : {}),
      });
      setRootCause('');
      setShowResolve(false);
      await onChanged(incident._id);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setWorking(false);
    }
  }

  async function submitNote(event) {
    event.preventDefault();
    setWorking(true);
    setError('');
    try {
      await addIncidentTimelineEntry(incident._id, note);
      setNote('');
      await onChanged(incident._id);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setWorking(false);
    }
  }

  const runbook = incident.runbookId && typeof incident.runbookId === 'object'
    ? incident.runbookId
    : null;

  return (
    <div className="fixed inset-0 z-40 bg-black/75" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <aside ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="incident-detail-title" className="ml-auto flex h-full w-full max-w-2xl flex-col border-l border-hairline bg-canvas">
        <div className="flex items-start justify-between border-b border-hairline bg-surface px-6 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <SeverityBadge severity={incident.severity} />
            <div className="min-w-0">
              <h2 id="incident-detail-title" className="text-base font-medium text-ink">{incident.title}</h2>
              <p className="mt-1 font-mono text-xs tabular-nums text-muted">
                <span className="text-ink">{incident._id?.slice(-8)}</span> · {getServiceName(incident.serviceId)} · {formatDate(incident.createdAt)}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close incident details" className="ml-3 flex h-9 w-9 items-center justify-center rounded-[var(--r-sm)] text-muted hover:bg-canvas hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 divide-y divide-hairline overflow-y-auto">
          {error && (
            <div className="px-6 py-3">
              <p role="alert" className="rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>
            </div>
          )}

          <section className="px-6 py-5">
            <div className="flex flex-wrap items-center gap-3">
              <StatusPill status={incident.status} />
              <span className="font-mono text-xs text-muted">
                Reporter: {getAssigneeName(incident.reporterId) === 'Unassigned' ? incident.reporterId?.email || 'Responder' : incident.reporterId.name}
              </span>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-ink/90">{incident.description}</p>
            {incident.rootCause && (
              <div className="mt-4 border-l-2 border-accent pl-3 text-xs leading-5 text-ink">
                <span className="font-mono text-[11px] uppercase tracking-wider text-accent">Root cause</span>
                <p className="mt-0.5 text-sm text-ink">{incident.rootCause}</p>
              </div>
            )}
          </section>

          <section className="bg-surface/50 px-6 py-4">
            <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">State transition</h3>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {TRANSITIONS[incident.status]?.map((status) => status === 'RESOLVED' ? (
                <button key={status} type="button" onClick={() => { setShowResolve(!showResolve); setError(''); }} disabled={working} className="sre-btn-primary min-h-10 rounded-[var(--r-sm)] bg-accent px-3.5 py-1.5 text-xs font-semibold text-canvas disabled:opacity-50 sm:min-h-8">
                  Resolve
                </button>
              ) : (
                <button key={status} type="button" onClick={() => transitionTo(status)} disabled={working} className="sre-btn-secondary min-h-10 rounded-[var(--r-sm)] border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink disabled:opacity-50 sm:min-h-8">
                  Move to {status.toLowerCase()}
                </button>
              ))}
            </div>
            {showResolve && (
              <form onSubmit={(event) => { event.preventDefault(); transitionTo('RESOLVED'); }} className="mt-3.5 space-y-2.5 border-t border-hairline pt-3.5">
                <label htmlFor="root-cause" className="block text-xs font-medium text-ink">Root cause <span className="text-red-400">required to resolve</span></label>
                <textarea id="root-cause" rows={3} value={rootCause} onChange={(event) => setRootCause(event.target.value)} placeholder="Describe the underlying cause…" className="w-full resize-y rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder-muted outline-none focus:border-accent" />
                <button type="submit" disabled={working} className="sre-btn-primary min-h-10 rounded-[var(--r-sm)] bg-accent px-3.5 py-1.5 text-xs font-semibold text-canvas disabled:opacity-50 sm:min-h-8">
                  Confirm resolution
                </button>
              </form>
            )}
          </section>

          {runbook && (
            <section className="px-6 py-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-accent">Linked runbook</p>
                  <h3 className="mt-1 text-sm font-medium text-ink">{runbook.title}</h3>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted" />
              </div>
              {runbook.summary && <p className="mt-1 text-xs text-muted">{runbook.summary}</p>}
              <pre className="mt-3 max-h-52 overflow-auto whitespace-pre-wrap rounded-[var(--r-sm)] border border-hairline bg-surface p-3.5 font-mono text-xs leading-5 text-ink">{runbook.steps}</pre>
            </section>
          )}

          <section className="px-6 py-5">
            <h3 className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">Timeline</h3>
            <div className="mt-3 space-y-3.5">
              {incident.timeline?.slice().reverse().map((entry) => (
                <div key={entry._id || `${entry.action}-${entry.createdAt}`} className="relative flex gap-3">
                  <div className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  <div className="min-w-0 flex-1 border-b border-hairline pb-3.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">{entry.action.replaceAll('_', ' ')}</p>
                      <time className="font-mono text-[11px] tabular-nums text-muted">{formatDate(entry.createdAt)}</time>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-[13px] leading-5 text-ink/90">{entry.note}</p>
                    <p className="mt-1 font-mono text-[11px] text-muted">{entry.actorId?.name || entry.actorId?.email || 'Responder'}</p>
                  </div>
                </div>
              ))}
              {!incident.timeline?.length && <p className="text-xs text-muted">No timeline entries yet.</p>}
            </div>
            <form onSubmit={submitNote} className="mt-4 flex items-end gap-2">
              <label className="flex-1">
                <span className="mb-1 block text-xs font-medium text-ink">Add an update</span>
                <textarea required minLength={1} rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Share an investigation note…" className="w-full resize-y rounded-[var(--r-sm)] border border-hairline bg-surface px-3 py-2 text-xs text-ink placeholder-muted outline-none focus:border-accent" />
              </label>
              <button type="submit" disabled={working || !note.trim()} aria-label="Post update" className="sre-btn-primary mb-0.5 flex h-10 w-10 items-center justify-center rounded-[var(--r-sm)] bg-accent text-canvas disabled:opacity-50">
                {working ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </form>
          </section>
        </div>
      </aside>
    </div>
  );
}

export default function IncidentsPage() {
  const [services, setServices] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
  const [filters, setFilters] = useState({ status: '', severity: '', serviceId: '', q: '' });
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState(null);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: pagination.page,
        limit: PAGE_SIZE,
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
      };
      const result = await listIncidents(params);
      setIncidents(result.incidents);
      setPagination(result.pagination);
      setError('');
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.page]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  useEffect(() => {
    let active = true;
    listServices()
      .then(({ services: results }) => {
        if (active) setServices(results);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err).message);
      });
    return () => {
      active = false;
    };
  }, []);

  async function refreshSelected(id) {
    const [{ incident }, result] = await Promise.all([
      getIncident(id),
      listIncidents({
        page: pagination.page,
        limit: PAGE_SIZE,
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
      }),
    ]);
    setSelectedIncident(incident);
    setIncidents(result.incidents);
    setPagination(result.pagination);
  }

  async function handleCreated() {
    setShowCreate(false);
    setFilters((current) => ({ ...current, status: '', severity: '', serviceId: '', q: '' }));
    setKeyword('');
    if (pagination.page !== 1 || Object.values(filters).some(Boolean)) {
      setPagination((current) => ({ ...current, page: 1 }));
    } else {
      await loadIncidents();
    }
  }

  async function openIncident(id) {
    setError('');
    try {
      const { incident } = await getIncident(id);
      setSelectedIncident(incident);
    } catch (err) {
      setError(extractApiError(err).message);
    }
  }

  function applyFilters(event) {
    event.preventDefault();
    setPagination((current) => ({ ...current, page: 1 }));
    setFilters((current) => ({ ...current, q: keyword.trim() }));
  }

  const totalPages = Math.max(pagination.totalPages, 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.03em] text-ink">Incident Queue</h1>
          <p className="mt-1 font-mono text-xs tabular-nums text-muted">
            {pagination.total.toLocaleString()} total · Page {pagination.page} of {totalPages}
          </p>
        </div>
        <button type="button" onClick={() => setShowCreate(true)} disabled={!services.length} className="sre-btn-primary inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--r-sm)] bg-accent px-4 py-2 text-xs font-semibold text-canvas disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9">
          <Plus className="h-3.5 w-3.5" />
          New Incident
        </button>
      </div>

      {error && <div role="alert" className="rounded-[var(--r-sm)] border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-300">{error}</div>}

      {/* Unified Queue + Integrated Filter Toolbar */}
      <section className="overflow-hidden rounded-[var(--r-md)] border border-hairline bg-surface">
        <form onSubmit={applyFilters} className="grid gap-2.5 border-b border-hairline bg-canvas/50 p-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_minmax(220px,1.3fr)_auto_auto]">
          <label>
            <span className="sr-only">Filter by status</span>
            <select aria-label="Filter by status" value={filters.status} onChange={(event) => {
              setFilters((current) => ({ ...current, status: event.target.value }));
              setPagination((current) => ({ ...current, page: 1 }));
            }} className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-2.5 text-xs text-ink outline-none focus:border-accent sm:h-9">
              <option value="">All statuses</option>
              {STATUSES.map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by severity</span>
            <select aria-label="Filter by severity" value={filters.severity} onChange={(event) => {
              setFilters((current) => ({ ...current, severity: event.target.value }));
              setPagination((current) => ({ ...current, page: 1 }));
            }} className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-2.5 font-mono text-xs text-ink outline-none focus:border-accent sm:h-9">
              <option value="">All severities</option>
              {SEVERITIES.map((severity) => <option key={severity}>{severity}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by service</span>
            <select aria-label="Filter by service" value={filters.serviceId} onChange={(event) => {
              setFilters((current) => ({ ...current, serviceId: event.target.value }));
              setPagination((current) => ({ ...current, page: 1 }));
            }} className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas px-2.5 text-xs text-ink outline-none focus:border-accent sm:h-9">
              <option value="">All services</option>
              {services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}
            </select>
          </label>
          <label className="relative">
            <span className="sr-only">Search incidents</span>
            <Search className="pointer-events-none absolute left-2.5 top-3 h-3.5 w-3.5 text-muted sm:top-2.5" />
            <input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="Search incidents…" className="h-10 w-full rounded-[var(--r-sm)] border border-hairline bg-canvas pl-8 pr-3 text-xs text-ink placeholder-muted outline-none focus:border-accent sm:h-9" />
          </label>
          <button type="submit" className="sre-btn-secondary h-10 rounded-[var(--r-sm)] border border-hairline bg-canvas px-4 text-xs font-medium text-ink sm:h-9">Apply</button>
          <div className="flex items-center justify-end px-1">
            {loading && <LoaderCircle className="h-4 w-4 animate-spin text-accent" />}
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="border-b border-hairline bg-canvas/60 font-mono text-[11px] uppercase tracking-wider text-muted">
              <tr>
                <th className="px-5 py-3 font-medium">Incident</th>
                <th className="px-4 py-3 font-medium">Severity</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Service</th>
                <th className="px-4 py-3 font-medium">Assignee</th>
                <th className="px-5 py-3 text-right font-medium">Age</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {incidents.map((incident) => (
                <tr
                  key={incident._id}
                  tabIndex={0}
                  onClick={() => openIncident(incident._id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openIncident(incident._id);
                    }
                  }}
                  className="cursor-pointer outline-none transition-colors hover:bg-canvas/55 focus-visible:bg-canvas/55 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-accent"
                >
                  <td className="max-w-md px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="shrink-0 font-mono text-xs text-muted">{incident._id?.slice(-6)}</span>
                      <span className="truncate font-medium text-ink">{incident.title}</span>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-muted">{incident.description}</div>
                  </td>
                  <td className="px-4 py-3.5"><SeverityBadge severity={incident.severity} /></td>
                  <td className="px-4 py-3.5"><StatusPill status={incident.status} /></td>
                  <td className="px-4 py-3.5 text-ink">{getServiceName(incident.serviceId)}</td>
                  <td className="px-4 py-3.5 text-muted">{getAssigneeName(incident.assigneeId)}</td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono text-xs tabular-nums text-muted">
                    <span className="inline-flex items-center justify-end gap-1.5"><Clock3 className="h-3 w-3 text-muted" />{getAge(incident.createdAt)}</span>
                  </td>
                </tr>
              ))}
              {!loading && incidents.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-5 py-12 text-center">
                    <AlertTriangle className="mx-auto h-6 w-6 text-muted" />
                    <p className="mt-2 text-xs text-muted">No incidents match these filters.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-hairline bg-canvas/50 px-5 py-3">
          <p className="font-mono text-xs tabular-nums text-muted">Page {pagination.page} of {totalPages}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPagination((current) => ({ ...current, page: Math.max(1, current.page - 1) }))} disabled={loading || pagination.page <= 1} className="sre-btn-secondary inline-flex min-h-9 items-center gap-1 rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 py-1 text-xs font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40">
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            <button type="button" onClick={() => setPagination((current) => ({ ...current, page: Math.min(totalPages, current.page + 1) }))} disabled={loading || pagination.page >= totalPages} className="sre-btn-secondary inline-flex min-h-9 items-center gap-1 rounded-[var(--r-sm)] border border-hairline bg-canvas px-3 py-1 text-xs font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40">
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {showCreate && <IncidentModal services={services} onClose={() => setShowCreate(false)} onCreated={handleCreated} />}
      {selectedIncident && (
        <IncidentDrawer
          key={selectedIncident._id}
          incident={selectedIncident}
          onClose={() => setSelectedIncident(null)}
          onChanged={refreshSelected}
        />
      )}
    </div>
  );
}
