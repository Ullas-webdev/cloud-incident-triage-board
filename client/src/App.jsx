import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUpRight,
  Bell,
  Check,
  CircleAlert,
  Clock3,
  Cloud,
  Command,
  Download,
  FileText,
  Layers3,
  MessageSquarePlus,
  Pencil,
  Plus,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sparkles,
  Trash2,
  UserCheck,
  X
} from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const statusOptions = ['Open', 'Investigating', 'Resolved'];
const severityOptions = ['Critical', 'High', 'Medium', 'Low'];
const severityRank = { Critical: 4, High: 3, Medium: 2, Low: 1 };
const emptyForm = { title: '', service: '', severity: 'Medium', assignee: '', description: '' };

const sampleIncidents = [
  {
    title: 'Elevated p99 latency on Checkout API',
    service: 'Checkout API',
    severity: 'Critical',
    assignee: 'On-call SRE',
    description: 'p99 response time spiked from 180ms to 2.4s after connection pool saturation on primary DB.'
  },
  {
    title: 'Redis cache eviction rate above threshold',
    service: 'Session Cache',
    severity: 'High',
    assignee: 'Platform Team',
    description: 'Memory utilization reached 92% in us-east-1 cluster; investigating TTL configuration.'
  },
  {
    title: 'Webhook delivery retries increasing',
    service: 'Billing Webhooks',
    severity: 'Medium',
    assignee: 'Payments Squad',
    description: 'Intermittent 504 timeouts observed from downstream partner endpoint.'
  }
];

function relativeTime(date) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function formatTimestamp(date) {
  if (!date) return '—';
  return new Date(date).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDurationMinutes(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hours}h ${rem}m` : `${hours}h`;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning.';
  if (hour < 17) return 'Good afternoon.';
  return 'Good evening.';
}

function csvEscape(value) {
  const text = String(value ?? '').replace(/"/g, '""');
  return `"${text}"`;
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API}${path}`, options);
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new Error(data?.message || `Request failed (${response.status}).`);
  }
  return data;
}

function App() {
  const [incidents, setIncidents] = useState([]);
  const [activeView, setActiveView] = useState('incidents');
  const [statusFilter, setStatusFilter] = useState('All incidents');
  const [severityFilter, setSeverityFilter] = useState('All severities');
  const [serviceFilter, setServiceFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState('');

  const [health, setHealth] = useState({ status: 'checking', database: 'unknown', checkedAt: null });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [form, setForm] = useState(emptyForm);

  const [selectedId, setSelectedId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [noteForm, setNoteForm] = useState({ author: '', message: '' });
  const [savingNote, setSavingNote] = useState(false);
  const [noteError, setNoteError] = useState('');

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const searchInputRef = useRef(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [incidentsResult, healthResult] = await Promise.allSettled([
        apiRequest('/incidents'),
        fetch(`${API}/health`).then(async (res) => {
          const contentType = res.headers.get('content-type') || '';
          const body = contentType.includes('application/json') ? await res.json() : {};
          return { ok: res.ok, body };
        })
      ]);

      if (incidentsResult.status === 'fulfilled') {
        setIncidents(incidentsResult.value.incidents || []);
      } else {
        setError(`${incidentsResult.reason.message} Check that the API and MongoDB are running.`);
      }

      if (healthResult.status === 'fulfilled') {
        const { ok, body } = healthResult.value;
        setHealth({
          status: ok && body.database === 'connected' ? 'ok' : 'degraded',
          database: body.database || (ok ? 'connected' : 'disconnected'),
          checkedAt: new Date()
        });
      } else {
        setHealth({ status: 'offline', database: 'disconnected', checkedAt: new Date() });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    function handleKeyDown(event) {
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setNotificationsOpen(false);
        setCommandOpen((open) => !open);
        return;
      }
      if (mod && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setCommandOpen(false);
        setNotificationsOpen(false);
        setActiveView('incidents');
        setTimeout(() => searchInputRef.current?.focus(), 0);
        return;
      }
      if (event.key === 'Escape') {
        setCommandOpen(false);
        setNotificationsOpen(false);
        if (modalOpen) {
          setModalOpen(false);
          setModalError('');
        } else if (selectedId) {
          setSelectedId(null);
          setConfirmDeleteId(null);
          setNoteError('');
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, selectedId]);

  const selectedIncident = useMemo(
    () => incidents.find((item) => item._id === selectedId) || null,
    [incidents, selectedId]
  );

  const visibleIncidents = useMemo(() => {
    const filtered = incidents.filter((item) => {
      const matchesStatus = statusFilter === 'All incidents' || item.status === statusFilter;
      const matchesSeverity = severityFilter === 'All severities' || item.severity === severityFilter;
      const matchesService = !serviceFilter || item.service === serviceFilter;
      const term = query.trim().toLowerCase();
      const incidentCode = `inc-${item._id.slice(-5).toLowerCase()}`;
      const matchesSearch = !term
        || `${item.title} ${item.service} ${item.description} ${item.assignee || ''} ${incidentCode}`
          .toLowerCase()
          .includes(term);
      return matchesStatus && matchesSeverity && matchesService && matchesSearch;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'severity') {
        return (severityRank[b.severity] || 0) - (severityRank[a.severity] || 0)
          || new Date(b.createdAt) - new Date(a.createdAt);
      }
      if (sortBy === 'updated') {
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [incidents, statusFilter, severityFilter, serviceFilter, query, sortBy]);

  const openCount = useMemo(
    () => incidents.filter((item) => item.status !== 'Resolved').length,
    [incidents]
  );
  const criticalCount = useMemo(
    () => incidents.filter((item) => item.severity === 'Critical' && item.status !== 'Resolved').length,
    [incidents]
  );
  const resolvedCount = useMemo(
    () => incidents.filter((item) => item.status === 'Resolved').length,
    [incidents]
  );

  const resolutionStats = useMemo(() => {
    const resolved = incidents.filter((item) => item.status === 'Resolved');
    const rate = incidents.length ? Math.round((resolved.length / incidents.length) * 100) : 0;
    if (!resolved.length) return { rate, mttr: '—' };
    const totalMs = resolved.reduce(
      (sum, item) => sum + Math.max(0, new Date(item.updatedAt) - new Date(item.createdAt)),
      0
    );
    return { rate, mttr: formatDurationMinutes(totalMs / resolved.length) };
  }, [incidents]);

  const activeAlerts = useMemo(
    () => incidents.filter((item) => item.status !== 'Resolved').slice(0, 6),
    [incidents]
  );

  const serviceSummaries = useMemo(() => {
    const map = new Map();
    for (const item of incidents) {
      const existing = map.get(item.service) || {
        name: item.service,
        total: 0,
        active: 0,
        criticalOrHigh: 0,
        resolved: 0,
        latestUpdatedAt: item.updatedAt
      };
      existing.total += 1;
      if (item.status === 'Resolved') existing.resolved += 1;
      else existing.active += 1;
      if ((item.severity === 'Critical' || item.severity === 'High') && item.status !== 'Resolved') {
        existing.criticalOrHigh += 1;
      }
      if (new Date(item.updatedAt) > new Date(existing.latestUpdatedAt)) {
        existing.latestUpdatedAt = item.updatedAt;
      }
      map.set(item.service, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.active - a.active || b.total - a.total);
  }, [incidents]);

  const statusBreakdown = useMemo(
    () => statusOptions.map((status) => ({
      label: status,
      count: incidents.filter((item) => item.status === status).length
    })),
    [incidents]
  );

  const severityBreakdown = useMemo(
    () => severityOptions.map((severity) => ({
      label: severity,
      count: incidents.filter((item) => item.severity === severity).length
    })),
    [incidents]
  );

  function openCreateModal(prefillService = '') {
    setEditingId(null);
    setModalError('');
    setForm({ ...emptyForm, service: prefillService });
    setModalOpen(true);
  }

  function openEditModal(incident) {
    setEditingId(incident._id);
    setModalError('');
    setForm({
      title: incident.title,
      service: incident.service,
      severity: incident.severity,
      assignee: incident.assignee && incident.assignee !== 'Unassigned' ? incident.assignee : '',
      description: incident.description || ''
    });
    setModalOpen(true);
  }

  async function submitIncident(event) {
    event.preventDefault();
    setSaving(true);
    setModalError('');

    try {
      if (editingId) {
        const data = await apiRequest(`/incidents/${editingId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form)
        });
        setIncidents((current) => current.map((item) => (item._id === editingId ? data.incident : item)));
      } else {
        const data = await apiRequest('/incidents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form)
        });
        setIncidents((current) => [data.incident, ...current]);
        setActiveView('incidents');
      }
      setForm(emptyForm);
      setEditingId(null);
      setModalOpen(false);
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id, status) {
    setError('');
    try {
      const data = await apiRequest(`/incidents/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      setIncidents((current) => current.map((item) => (item._id === id ? data.incident : item)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function addTimelineNote(event) {
    event.preventDefault();
    if (!selectedIncident) return;
    setSavingNote(true);
    setNoteError('');
    try {
      const data = await apiRequest(`/incidents/${selectedIncident._id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author: noteForm.author.trim() || 'Responder',
          message: noteForm.message
        })
      });
      setIncidents((current) => current.map((item) => (item._id === selectedIncident._id ? data.incident : item)));
      setNoteForm((prev) => ({ ...prev, message: '' }));
    } catch (err) {
      setNoteError(err.message);
    } finally {
      setSavingNote(false);
    }
  }

  async function deleteIncident(id) {
    setDeleting(true);
    setError('');
    try {
      await apiRequest(`/incidents/${id}`, { method: 'DELETE' });
      setIncidents((current) => current.filter((item) => item._id !== id));
      setSelectedId(null);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  async function loadSampleData() {
    setSeeding(true);
    setError('');
    try {
      const created = [];
      for (const sample of sampleIncidents) {
        const data = await apiRequest('/incidents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sample)
        });
        created.push(data.incident);
      }
      setIncidents((current) => [...created.reverse(), ...current]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSeeding(false);
    }
  }

  function exportCsv() {
    const headers = ['ID', 'Title', 'Service', 'Severity', 'Status', 'Assignee', 'Description', 'CreatedAt', 'UpdatedAt'];
    const rows = visibleIncidents.map((item) => [
      `INC-${item._id.slice(-5).toUpperCase()}`,
      item.title,
      item.service,
      item.severity,
      item.status,
      item.assignee || 'Unassigned',
      item.description || '',
      item.createdAt,
      item.updatedAt
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `signaldesk-incidents-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function jumpToServiceIncidents(serviceName) {
    setServiceFilter(serviceName);
    setStatusFilter('All incidents');
    setSeverityFilter('All severities');
    setActiveView('incidents');
  }

  const healthConnected = health.status === 'ok';
  const healthLabel = health.status === 'checking'
    ? 'Checking API status…'
    : healthConnected
      ? 'All systems operational'
      : 'API or DB unavailable';

  const breadcrumbName = activeView === 'overview'
    ? 'Overview'
    : activeView === 'services'
      ? 'Services'
      : 'Incidents';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#incidents"
          aria-label="SignalDesk home"
          onClick={(event) => {
            event.preventDefault();
            setActiveView('incidents');
          }}
        >
          <span className="brand-mark"><Activity size={19} strokeWidth={2.5} /></span>
          <span>signal<span className="brand-light">desk</span></span>
        </a>

        <div className="workspace-switch">
          <span className="workspace-avatar">F</span>
          <span className="workspace-copy">
            <b>Frigga Cloud</b>
            <small>Engineering workspace</small>
          </span>
        </div>

        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Workspace navigation">
          <button
            type="button"
            className={`nav-item ${activeView === 'incidents' ? 'active' : ''}`}
            onClick={() => setActiveView('incidents')}
          >
            <Layers3 size={17} />
            <span>Incidents</span>
            <span className="nav-count">{openCount}</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeView === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveView('overview')}
          >
            <Activity size={17} />
            <span>Overview</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeView === 'services' ? 'active' : ''}`}
            onClick={() => setActiveView('services')}
          >
            <Cloud size={17} />
            <span>Services</span>
            <span className="nav-count muted">{serviceSummaries.length}</span>
          </button>
        </nav>

        <div className="side-bottom">
          <button
            type="button"
            className={`uptime-card ${healthConnected ? '' : 'degraded'}`}
            onClick={loadWorkspace}
            title="Click to re-check API and MongoDB health"
          >
            <div className={`uptime-icon ${healthConnected ? '' : 'degraded'}`}>
              {healthConnected ? <ShieldCheck size={17} /> : <ShieldAlert size={17} />}
            </div>
            <div>
              <b>{healthLabel}</b>
              <span>
                {health.checkedAt ? `Checked ${relativeTime(health.checkedAt)}` : 'Checking connection…'}
              </span>
            </div>
            <span className={`online-dot ${healthConnected ? '' : 'degraded'}`} />
          </button>

          <div className="profile">
            <div className="profile-avatar">U</div>
            <div className="profile-copy">
              <b>Your workspace</b>
              <span>Incident commander</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-area" id="top">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <b>{breadcrumbName}</b>
          </div>

          <div className="top-actions">
            <button
              type="button"
              className="keyboard-hint"
              onClick={() => {
                setNotificationsOpen(false);
                setCommandOpen(true);
              }}
              aria-label="Open quick command menu"
              title="Open command menu (Ctrl/Cmd + K)"
            >
              <Command size={12} /> K
            </button>

            <div className="popover-anchor">
              <button
                type="button"
                className="icon-button"
                aria-label="Active incident notifications"
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setCommandOpen(false);
                  setNotificationsOpen((open) => !open);
                }}
              >
                <Bell size={18} />
                {openCount > 0 && <i />}
              </button>

              {notificationsOpen && (
                <div className="notifications-popover" role="region" aria-label="Active alerts">
                  <div className="popover-head">
                    <b>Active queue ({openCount})</b>
                    <button type="button" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications">
                      <X size={14} />
                    </button>
                  </div>
                  {activeAlerts.length === 0 ? (
                    <p className="popover-empty">No unresolved incidents right now.</p>
                  ) : (
                    <div className="popover-list">
                      {activeAlerts.map((item) => (
                        <button
                          key={item._id}
                          type="button"
                          className="popover-item"
                          onClick={() => {
                            setNotificationsOpen(false);
                            setNoteError('');
                            setSelectedId(item._id);
                          }}
                        >
                          <span className={`severity-pill ${item.severity.toLowerCase()}`}>
                            <i />{item.severity}
                          </span>
                          <div>
                            <b>{item.title}</b>
                            <span>{item.service} · {item.status}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="top-avatar" title="Incident commander">U</div>
          </div>
        </header>

        <div className="content-wrap">
          <section className="page-heading">
            <div>
              <div className="eyebrow">
                <span className={`live-dot ${healthConnected ? '' : 'degraded'}`} /> INCIDENT RESPONSE
              </div>
              <h1>{getGreeting()}</h1>
              <p>Here’s what’s happening across your services today.</p>
            </div>
            <button type="button" className="primary-button" onClick={() => openCreateModal()}>
              <Plus size={17} /> New incident
            </button>
          </section>

          <section className="metrics" aria-label="Incident summary">
            <article className="metric-card">
              <div className="metric-top">
                <span>Active incidents</span>
                <span className="metric-icon amber"><Siren size={17} /></span>
              </div>
              <div className="metric-value">
                {openCount}
                <span className="metric-trend"><ArrowUpRight size={14} /> live</span>
              </div>
              <div className="metric-foot">Open or investigating in queue</div>
            </article>

            <article className="metric-card">
              <div className="metric-top">
                <span>Critical severity</span>
                <span className="metric-icon red"><CircleAlert size={17} /></span>
              </div>
              <div className="metric-value">
                {criticalCount}
                <span className="metric-caption">unresolved</span>
              </div>
              <div className="metric-foot">Prioritize these incidents first</div>
            </article>

            <article className="metric-card">
              <div className="metric-top">
                <span>Resolved incidents</span>
                <span className="metric-icon green"><Check size={17} /></span>
              </div>
              <div className="metric-value">
                {resolvedCount}
                <span className="metric-trend positive"><ArrowDown size={14} /> {resolutionStats.rate}%</span>
              </div>
              <div className="metric-foot">Avg resolution time: {resolutionStats.mttr}</div>
            </article>
          </section>

          {error && (
            <div className="error-banner standalone" role="alert">
              <CircleAlert size={16} />
              <span>{error}</span>
              <button type="button" aria-label="Dismiss error" onClick={() => setError('')}>
                <X size={15} />
              </button>
            </div>
          )}

          {activeView === 'incidents' && (
            <section className="incident-panel" id="incidents">
              <div className="panel-heading">
                <div>
                  <h2>Incident feed</h2>
                  <p>Click any row to view description, responder notes, and status timeline.</p>
                </div>
                <div className="heading-actions">
                  {visibleIncidents.length > 0 && (
                    <button type="button" className="refresh-button" onClick={exportCsv}>
                      <Download size={14} /> Export CSV
                    </button>
                  )}
                  <button type="button" className="refresh-button" onClick={loadWorkspace}>
                    <Activity size={15} /> Refresh
                  </button>
                </div>
              </div>

              <div className="toolbar">
                <div className="filter-tabs">
                  {['All incidents', ...statusOptions].map((status) => (
                    <button
                      type="button"
                      key={status}
                      className={statusFilter === status ? 'filter-tab selected' : 'filter-tab'}
                      onClick={() => setStatusFilter(status)}
                    >
                      {status}
                      <span>
                        {status === 'All incidents'
                          ? incidents.length
                          : incidents.filter((item) => item.status === status).length}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="toolbar-controls">
                  {serviceFilter && (
                    <button
                      type="button"
                      className="filter-chip"
                      onClick={() => setServiceFilter('')}
                      title="Clear service filter"
                    >
                      Service: {serviceFilter} <X size={12} />
                    </button>
                  )}

                  <select
                    aria-label="Filter by severity"
                    className="severity-filter"
                    value={severityFilter}
                    onChange={(event) => setSeverityFilter(event.target.value)}
                  >
                    <option value="All severities">All severities</option>
                    {severityOptions.map((level) => (
                      <option key={level} value={level}>{level}</option>
                    ))}
                  </select>

                  <select
                    aria-label="Sort incidents"
                    className="severity-filter"
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value)}
                  >
                    <option value="newest">Sort: Newest</option>
                    <option value="severity">Sort: Severity</option>
                    <option value="updated">Sort: Updated</option>
                  </select>

                  <label className="search-box">
                    <Search size={16} />
                    <input
                      ref={searchInputRef}
                      aria-label="Search incidents"
                      placeholder="Search incidents..."
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                    />
                    {query ? (
                      <button
                        type="button"
                        className="clear-search"
                        aria-label="Clear search"
                        onClick={() => setQuery('')}
                      >
                        <X size={12} />
                      </button>
                    ) : (
                      <kbd>⌘ F</kbd>
                    )}
                  </label>
                </div>
              </div>

              <div className="table-head">
                <span>INCIDENT</span>
                <span>SERVICE</span>
                <span>SEVERITY</span>
                <span>STATUS</span>
                <span>UPDATED</span>
              </div>

              <div className="incident-list">
                {loading ? (
                  <div className="empty-state">
                    <div className="loader" />
                    <b>Loading your incident feed</b>
                    <span>Connecting to your workspace…</span>
                  </div>
                ) : visibleIncidents.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon"><Activity size={21} /></div>
                    <b>{incidents.length ? 'No incidents match this view' : 'Your response queue is clear'}</b>
                    <span>
                      {incidents.length
                        ? 'Try another status, severity, service filter, or search term.'
                        : 'Create an incident or load sample cloud incidents to explore the board.'}
                    </span>
                    {incidents.length ? (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          setStatusFilter('All incidents');
                          setSeverityFilter('All severities');
                          setServiceFilter('');
                          setQuery('');
                        }}
                      >
                        Reset all filters
                      </button>
                    ) : (
                      <div className="empty-actions">
                        <button type="button" className="text-button" onClick={() => openCreateModal()}>
                          Create your first incident <ArrowUpRight size={14} />
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          disabled={seeding}
                          onClick={loadSampleData}
                        >
                          <Sparkles size={13} /> {seeding ? 'Loading samples…' : 'Load sample incidents'}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  visibleIncidents.map((incident) => (
                    <article
                      className="incident-row clickable"
                      key={incident._id}
                      onClick={() => {
                        setConfirmDeleteId(null);
                        setNoteError('');
                        setSelectedId(incident._id);
                      }}
                    >
                      <div className="incident-title">
                        <span className={`incident-symbol ${incident.severity.toLowerCase()}`}>
                          {incident.severity === 'Critical' ? <Siren size={15} /> : <CircleAlert size={15} />}
                        </span>
                        <div>
                          <b>{incident.title}</b>
                          <span className="incident-id">
                            INC-{incident._id.slice(-5).toUpperCase()}
                            {incident.assignee && incident.assignee !== 'Unassigned'
                              ? ` · ${incident.assignee}`
                              : ''}
                            {incident.description ? (
                              <span className="desc-hint"> · <FileText size={10} /> {incident.description}</span>
                            ) : null}
                          </span>
                        </div>
                      </div>

                      <div className="service-cell">
                        <span className="service-dot" />
                        {incident.service}
                      </div>

                      <div>
                        <span className={`severity-pill ${incident.severity.toLowerCase()}`}>
                          <i />{incident.severity}
                        </span>
                      </div>

                      <div onClick={(event) => event.stopPropagation()}>
                        <select
                          aria-label={`Status for ${incident.title}`}
                          className={`status-select ${incident.status.toLowerCase()}`}
                          value={incident.status}
                          onChange={(event) => updateStatus(incident._id, event.target.value)}
                        >
                          {statusOptions.map((status) => (
                            <option key={status}>{status}</option>
                          ))}
                        </select>
                      </div>

                      <div className="time-cell">
                        <Clock3 size={14} />
                        {relativeTime(incident.updatedAt)}
                      </div>
                    </article>
                  ))
                )}
              </div>

              <div className="panel-footer">
                <span>
                  Showing <b>{visibleIncidents.length}</b> of <b>{incidents.length}</b> incidents
                </span>
                <span className="footer-status">
                  <span className={`online-dot ${healthConnected ? '' : 'degraded'}`} />
                  {healthConnected ? 'API & MongoDB connected' : 'API / database disconnected'}
                </span>
              </div>
            </section>
          )}

          {activeView === 'overview' && (
            <section className="overview-grid" id="overview">
              <article className="incident-panel overview-card">
                <div className="panel-heading">
                  <div>
                    <h2>Status distribution</h2>
                    <p>Current triage stage across {incidents.length} loaded incidents.</p>
                  </div>
                </div>
                <div className="breakdown-list">
                  {statusBreakdown.map(({ label, count }) => {
                    const pct = incidents.length ? Math.round((count / incidents.length) * 100) : 0;
                    return (
                      <div className="breakdown-row" key={label}>
                        <div className="breakdown-meta">
                          <span>{label}</span>
                          <b>{count} ({pct}%)</b>
                        </div>
                        <div className="progress-track">
                          <div className={`progress-fill status-${label.toLowerCase()}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>

              <article className="incident-panel overview-card">
                <div className="panel-heading">
                  <div>
                    <h2>Severity mix</h2>
                    <p>Incident breakdown by impact level.</p>
                  </div>
                </div>
                <div className="breakdown-list">
                  {severityBreakdown.map(({ label, count }) => {
                    const pct = incidents.length ? Math.round((count / incidents.length) * 100) : 0;
                    return (
                      <div className="breakdown-row" key={label}>
                        <div className="breakdown-meta">
                          <span>{label}</span>
                          <b>{count} ({pct}%)</b>
                        </div>
                        <div className="progress-track">
                          <div className={`progress-fill severity-${label.toLowerCase()}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>

              <article className="incident-panel overview-card overview-wide">
                <div className="panel-heading">
                  <div>
                    <h2>Recent activity & SRE telemetry</h2>
                    <p>Latest updated incidents, resolution performance, and live system health.</p>
                  </div>
                  <button type="button" className="refresh-button" onClick={loadWorkspace}>
                    <Activity size={15} /> Refresh health
                  </button>
                </div>

                <div className="health-strip">
                  <span>API status: <b>{health.status}</b></span>
                  <span>Database: <b>{health.database}</b></span>
                  <span>Resolution rate: <b>{resolutionStats.rate}%</b></span>
                  <span>Mean time to resolve: <b>{resolutionStats.mttr}</b></span>
                  <span>Last check: <b>{health.checkedAt ? formatTimestamp(health.checkedAt) : '—'}</b></span>
                </div>

                {incidents.length === 0 ? (
                  <div className="empty-state">
                    <b>No incidents recorded yet</b>
                    <span>Create an incident to populate overview trends.</span>
                  </div>
                ) : (
                  <div className="recent-list">
                    {incidents.slice(0, 5).map((item) => (
                      <button
                        type="button"
                        key={item._id}
                        className="recent-item"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setNoteError('');
                          setSelectedId(item._id);
                        }}
                      >
                        <span className={`severity-pill ${item.severity.toLowerCase()}`}>
                          <i />{item.severity}
                        </span>
                        <div className="recent-copy">
                          <b>{item.title}</b>
                          <span>{item.service} · {item.status} · {item.assignee || 'Unassigned'}</span>
                        </div>
                        <span className="time-cell"><Clock3 size={13} />{relativeTime(item.updatedAt)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </article>
            </section>
          )}

          {activeView === 'services' && (
            <section className="incident-panel" id="services">
              <div className="panel-heading">
                <div>
                  <h2>Affected services</h2>
                  <p>Services derived from recorded incidents in this workspace.</p>
                </div>
                <button type="button" className="refresh-button" onClick={loadWorkspace}>
                  <Activity size={15} /> Refresh
                </button>
              </div>

              {serviceSummaries.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon"><Server size={20} /></div>
                  <b>No services tracked yet</b>
                  <span>Services appear automatically when incidents are logged.</span>
                  <button type="button" className="text-button" onClick={() => openCreateModal()}>
                    Log an incident <ArrowUpRight size={14} />
                  </button>
                </div>
              ) : (
                <div className="services-grid">
                  {serviceSummaries.map((service) => (
                    <article className="service-card" key={service.name}>
                      <div className="service-card-head">
                        <div className="service-title-wrap">
                          <span className="service-badge"><Server size={15} /></span>
                          <div>
                            <b>{service.name}</b>
                            <span>Updated {relativeTime(service.latestUpdatedAt)}</span>
                          </div>
                        </div>
                        <span className={`severity-pill ${service.active > 0 ? 'medium' : 'low'}`}>
                          <i />{service.active > 0 ? `${service.active} active` : 'Healthy'}
                        </span>
                      </div>

                      <div className="service-stats">
                        <span>Total: <b>{service.total}</b></span>
                        <span>High/Critical: <b>{service.criticalOrHigh}</b></span>
                        <span>Resolved: <b>{service.resolved}</b></span>
                      </div>

                      <div className="service-card-actions">
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => jumpToServiceIncidents(service.name)}
                        >
                          View incidents
                        </button>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => openCreateModal(service.name)}
                        >
                          <Plus size={13} /> Report issue
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          <footer className="page-footer">
            <span>SignalDesk <span>·</span> Incident response, made clearer.</span>
            <span>Built for calm under pressure <span className="footer-heart">✦</span></span>
          </footer>
        </div>
      </main>

      {modalOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setModalOpen(false);
              setModalError('');
            }
          }}
        >
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">{editingId ? 'UPDATE INCIDENT' : 'INCIDENT INTAKE'}</span>
                <h2 id="modal-title">{editingId ? 'Edit incident details' : 'Create an incident'}</h2>
                <p>
                  {editingId
                    ? 'Update the title, affected service, severity, responder, or description.'
                    : 'Capture the signal. Your team can take it from here.'}
                </p>
              </div>
              <button
                type="button"
                className="icon-button close-button"
                onClick={() => {
                  setModalOpen(false);
                  setModalError('');
                }}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            {modalError && (
              <div className="error-banner modal-error" role="alert">
                <CircleAlert size={16} />
                <span>{modalError}</span>
                <button type="button" aria-label="Dismiss modal error" onClick={() => setModalError('')}>
                  <X size={14} />
                </button>
              </div>
            )}

            <form onSubmit={submitIncident}>
              <label className="field-label">
                Incident title
                <input
                  autoFocus
                  maxLength={100}
                  required
                  placeholder="e.g. Elevated API latency"
                  value={form.title}
                  onChange={(event) => {
                    setModalError('');
                    setForm({ ...form, title: event.target.value });
                  }}
                />
              </label>

              <div className="field-row">
                <label className="field-label">
                  Affected service
                  <input
                    maxLength={60}
                    required
                    placeholder="e.g. Payments API"
                    value={form.service}
                    onChange={(event) => {
                      setModalError('');
                      setForm({ ...form, service: event.target.value });
                    }}
                  />
                </label>

                <label className="field-label">
                  Responder <span className="optional">Optional</span>
                  <input
                    maxLength={40}
                    placeholder="e.g. On-call SRE"
                    value={form.assignee}
                    onChange={(event) => {
                      setModalError('');
                      setForm({ ...form, assignee: event.target.value });
                    }}
                  />
                </label>
              </div>

              <label className="field-label">
                Severity
                <select
                  value={form.severity}
                  onChange={(event) => {
                    setModalError('');
                    setForm({ ...form, severity: event.target.value });
                  }}
                >
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                  <option>Critical</option>
                </select>
              </label>

              <label className="field-label">
                What’s happening? <span className="optional">Optional</span>
                <textarea
                  maxLength={500}
                  rows={3}
                  placeholder="Add a short description or first observation…"
                  value={form.description}
                  onChange={(event) => {
                    setModalError('');
                    setForm({ ...form, description: event.target.value });
                  }}
                />
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    setModalOpen(false);
                    setModalError('');
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving
                    ? (editingId ? 'Saving…' : 'Creating…')
                    : (editingId ? <><Check size={16} /> Save changes</> : <><Plus size={16} /> Create incident</>)}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selectedIncident && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedId(null);
              setConfirmDeleteId(null);
              setNoteError('');
            }
          }}
        >
          <section className="modal detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">INC-{selectedIncident._id.slice(-5).toUpperCase()}</span>
                <h2 id="detail-title">{selectedIncident.title}</h2>
                <p>Service: <b>{selectedIncident.service}</b></p>
              </div>
              <button
                type="button"
                className="icon-button close-button"
                onClick={() => {
                  setSelectedId(null);
                  setConfirmDeleteId(null);
                  setNoteError('');
                }}
                aria-label="Close details"
              >
                <X size={19} />
              </button>
            </div>

            <div className="detail-meta-grid">
              <div>
                <span className="detail-label">Severity</span>
                <div>
                  <span className={`severity-pill ${selectedIncident.severity.toLowerCase()}`}>
                    <i />{selectedIncident.severity}
                  </span>
                </div>
              </div>

              <div>
                <span className="detail-label">Status</span>
                <div>
                  <select
                    aria-label="Update detail status"
                    className={`status-select ${selectedIncident.status.toLowerCase()}`}
                    value={selectedIncident.status}
                    onChange={(event) => updateStatus(selectedIncident._id, event.target.value)}
                  >
                    {statusOptions.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="detail-label">Responder</span>
                <span className="detail-value inline-icon">
                  <UserCheck size={12} /> {selectedIncident.assignee || 'Unassigned'}
                </span>
              </div>

              <div>
                <span className="detail-label">Updated</span>
                <span className="detail-value">{formatTimestamp(selectedIncident.updatedAt)}</span>
              </div>
            </div>

            <div className="detail-description">
              <span className="detail-label">Description & observations</span>
              <p>{selectedIncident.description || 'No description was provided for this incident.'}</p>
            </div>

            <div className="timeline-section">
              <span className="detail-label">Response timeline & notes ({selectedIncident.notes?.length || 0})</span>
              <div className="timeline-list">
                {selectedIncident.notes?.length ? (
                  [...selectedIncident.notes].reverse().map((entry, idx) => (
                    <div className={`timeline-item ${entry.kind === 'system' ? 'system' : ''}`} key={entry._id || idx}>
                      <div className="timeline-head">
                        <b>{entry.author || 'Responder'}</b>
                        <span>{entry.createdAt ? relativeTime(entry.createdAt) : 'logged'}</span>
                      </div>
                      <p>{entry.message}</p>
                    </div>
                  ))
                ) : (
                  <p className="timeline-empty">No triage notes recorded yet.</p>
                )}
              </div>

              {noteError && (
                <div className="error-banner modal-error" role="alert">
                  <CircleAlert size={14} />
                  <span>{noteError}</span>
                </div>
              )}

              <form className="note-form" onSubmit={addTimelineNote}>
                <input
                  maxLength={40}
                  placeholder="Responder name (optional)"
                  value={noteForm.author}
                  onChange={(event) => setNoteForm({ ...noteForm, author: event.target.value })}
                />
                <div className="note-input-row">
                  <input
                    maxLength={300}
                    required
                    placeholder="Add triage note, mitigation step, or handoff update…"
                    value={noteForm.message}
                    onChange={(event) => {
                      setNoteError('');
                      setNoteForm({ ...noteForm, message: event.target.value });
                    }}
                  />
                  <button type="submit" className="secondary-button" disabled={savingNote}>
                    <MessageSquarePlus size={14} /> {savingNote ? 'Adding…' : 'Post note'}
                  </button>
                </div>
              </form>
            </div>

            <div className="modal-actions detail-actions">
              {confirmDeleteId === selectedIncident._id ? (
                <div className="delete-confirm">
                  <span>Delete permanently?</span>
                  <button
                    type="button"
                    className="danger-button"
                    disabled={deleting}
                    onClick={() => deleteIncident(selectedIncident._id)}
                  >
                    {deleting ? 'Deleting…' : 'Confirm delete'}
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="ghost-danger-button"
                  onClick={() => setConfirmDeleteId(selectedIncident._id)}
                >
                  <Trash2 size={14} /> Delete
                </button>
              )}

              <div className="detail-right-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    const target = selectedIncident;
                    setSelectedId(null);
                    setNoteError('');
                    openEditModal(target);
                  }}
                >
                  <Pencil size={14} /> Edit
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => {
                    setSelectedId(null);
                    setConfirmDeleteId(null);
                    setNoteError('');
                  }}
                >
                  Done
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {commandOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => event.target === event.currentTarget && setCommandOpen(false)}
        >
          <section className="modal command-modal" role="dialog" aria-modal="true" aria-label="Quick commands">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">QUICK ACTIONS</span>
                <h2>Command menu</h2>
              </div>
              <button
                type="button"
                className="icon-button close-button"
                onClick={() => setCommandOpen(false)}
                aria-label="Close command menu"
              >
                <X size={19} />
              </button>
            </div>

            <div className="command-list">
              <button
                type="button"
                className="command-item"
                onClick={() => {
                  setCommandOpen(false);
                  openCreateModal();
                }}
              >
                <Plus size={15} /> Create new incident
              </button>
              <button
                type="button"
                className="command-item"
                onClick={() => {
                  setCommandOpen(false);
                  setActiveView('incidents');
                  setTimeout(() => searchInputRef.current?.focus(), 0);
                }}
              >
                <Search size={15} /> Search incidents
              </button>
              <button
                type="button"
                className="command-item"
                onClick={() => {
                  setCommandOpen(false);
                  setActiveView('incidents');
                }}
              >
                <Layers3 size={15} /> Go to Incidents feed
              </button>
              <button
                type="button"
                className="command-item"
                onClick={() => {
                  setCommandOpen(false);
                  setActiveView('overview');
                }}
              >
                <Activity size={15} /> Go to Overview analytics
              </button>
              <button
                type="button"
                className="command-item"
                onClick={() => {
                  setCommandOpen(false);
                  setActiveView('services');
                }}
              >
                <Cloud size={15} /> Go to Services directory
              </button>
              {visibleIncidents.length > 0 && (
                <button
                  type="button"
                  className="command-item"
                  onClick={() => {
                    setCommandOpen(false);
                    exportCsv();
                  }}
                >
                  <Download size={15} /> Export visible incidents (CSV)
                </button>
              )}
              <button
                type="button"
                className="command-item"
                onClick={() => {
                  setCommandOpen(false);
                  loadWorkspace();
                }}
              >
                <ShieldCheck size={15} /> Refresh feed & check API health
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
