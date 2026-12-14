import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDown, ArrowUpRight, Bell, Check, ChevronDown, CircleAlert, Clock3, Cloud, Command, Layers3, Plus, Search, ShieldCheck, Siren, X } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const statusOptions = ['Open', 'Investigating', 'Resolved'];

function relativeTime(date) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function App() {
  const [incidents, setIncidents] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All incidents');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: '', service: '', severity: 'Medium', description: '' });

  async function loadIncidents() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${API}/incidents`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not load incidents.');
      setIncidents(data.incidents);
    } catch (err) {
      setError(`${err.message} Check that the API and MongoDB are running.`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadIncidents(); }, []);

  const visibleIncidents = useMemo(() => incidents.filter((item) => {
    const matchesStatus = statusFilter === 'All incidents' || item.status === statusFilter;
    const term = query.trim().toLowerCase();
    const matchesSearch = !term || `${item.title} ${item.service} ${item.description}`.toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  }), [incidents, statusFilter, query]);

  const openCount = incidents.filter((item) => item.status !== 'Resolved').length;
  const criticalCount = incidents.filter((item) => item.severity === 'Critical' && item.status !== 'Resolved').length;
  const resolvedCount = incidents.filter((item) => item.status === 'Resolved').length;

  async function createIncident(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`${API}/incidents`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not create incident.');
      setIncidents((current) => [data.incident, ...current]);
      setForm({ title: '', service: '', severity: 'Medium', description: '' });
      setModalOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id, status) {
    setError('');
    try {
      const response = await fetch(`${API}/incidents/${id}/status`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not update status.');
      setIncidents((current) => current.map((item) => item._id === id ? data.incident : item));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#top" aria-label="SignalDesk home">
          <span className="brand-mark"><Activity size={19} strokeWidth={2.5} /></span>
          <span>signal<span className="brand-light">desk</span></span>
        </a>
        <div className="workspace-switch"><span className="workspace-avatar">F</span><span className="workspace-copy"><b>Frigga Cloud</b><small>Engineering workspace</small></span><ChevronDown size={15} /></div>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav">
          <a className="nav-item active" href="#incidents"><Layers3 size={17} /><span>Incidents</span><span className="nav-count">{openCount}</span></a>
          <a className="nav-item" href="#overview"><Activity size={17} /><span>Overview</span></a>
          <a className="nav-item" href="#services"><Cloud size={17} /><span>Services</span></a>
        </nav>
        <div className="side-bottom"><div className="uptime-card"><div className="uptime-icon"><ShieldCheck size={17} /></div><div><b>All systems operational</b><span>Last checked just now</span></div><span className="online-dot" /></div><div className="profile"><div className="profile-avatar">U</div><div className="profile-copy"><b>Your workspace</b><span>Incident commander</span></div><ChevronDown size={15} /></div></div>
      </aside>

      <main className="main-area" id="top">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>Incidents</b></div><div className="top-actions"><div className="keyboard-hint"><Command size={12} /> K</div><button className="icon-button" aria-label="Notifications"><Bell size={18} /><i /></button><div className="top-avatar">U</div></div></header>
        <div className="content-wrap">
          <section className="page-heading"><div><div className="eyebrow"><span className="live-dot" /> INCIDENT RESPONSE</div><h1>Good afternoon.</h1><p>Here’s what’s happening across your services today.</p></div><button className="primary-button" onClick={() => setModalOpen(true)}><Plus size={17} /> New incident</button></section>

          <section className="metrics" aria-label="Incident summary">
            <article className="metric-card"><div className="metric-top"><span>Active incidents</span><span className="metric-icon amber"><Siren size={17} /></span></div><div className="metric-value">{openCount}<span className="metric-trend"><ArrowUpRight size={14} /> live</span></div><div className="metric-foot">Needs attention from your team</div></article>
            <article className="metric-card"><div className="metric-top"><span>Critical severity</span><span className="metric-icon red"><CircleAlert size={17} /></span></div><div className="metric-value">{criticalCount}<span className="metric-caption">unresolved</span></div><div className="metric-foot">Prioritize these incidents first</div></article>
            <article className="metric-card"><div className="metric-top"><span>Resolved incidents</span><span className="metric-icon green"><Check size={17} /></span></div><div className="metric-value">{resolvedCount}<span className="metric-trend positive"><ArrowDown size={14} /> tracked</span></div><div className="metric-foot">Closed incidents in this workspace</div></article>
          </section>

          <section className="incident-panel" id="incidents">
            <div className="panel-heading"><div><h2>Incident feed</h2><p>A live view of your team's response queue.</p></div><button className="refresh-button" onClick={loadIncidents}><Activity size={15} /> Refresh</button></div>
            <div className="toolbar"><div className="filter-tabs">{['All incidents', ...statusOptions].map((status) => <button key={status} className={statusFilter === status ? 'filter-tab selected' : 'filter-tab'} onClick={() => setStatusFilter(status)}>{status}<span>{status === 'All incidents' ? incidents.length : incidents.filter((item) => item.status === status).length}</span></button>)}</div><label className="search-box"><Search size={16} /><input aria-label="Search incidents" placeholder="Search incidents..." value={query} onChange={(event) => setQuery(event.target.value)} /><kbd>⌘ F</kbd></label></div>
            {error && <div className="error-banner" role="alert"><CircleAlert size={16} /><span>{error}</span><button aria-label="Dismiss error" onClick={() => setError('')}><X size={15} /></button></div>}
            <div className="table-head"><span>INCIDENT</span><span>SERVICE</span><span>SEVERITY</span><span>STATUS</span><span>UPDATED</span></div>
            <div className="incident-list">
              {loading ? <div className="empty-state"><div className="loader" /><b>Loading your incident feed</b><span>Connecting to your workspace…</span></div> : visibleIncidents.length === 0 ? <div className="empty-state"><div className="empty-icon"><Activity size={21} /></div><b>{incidents.length ? 'No incidents match this view' : 'Your response queue is clear'}</b><span>{incidents.length ? 'Try another status or search term.' : 'Create an incident to start tracking a response.'}</span>{!incidents.length && <button className="text-button" onClick={() => setModalOpen(true)}>Create your first incident <ArrowUpRight size={14} /></button>}</div> : visibleIncidents.map((incident) => <article className="incident-row" key={incident._id}><div className="incident-title"><span className={`incident-symbol ${incident.severity.toLowerCase()}`}>{incident.severity === 'Critical' ? <Siren size={15} /> : <CircleAlert size={15} />}</span><div><b>{incident.title}</b><span className="incident-id">INC-{incident._id.slice(-5).toUpperCase()}</span></div></div><div className="service-cell"><span className="service-dot" />{incident.service}</div><div><span className={`severity-pill ${incident.severity.toLowerCase()}`}><i />{incident.severity}</span></div><div><select aria-label={`Status for ${incident.title}`} className={`status-select ${incident.status.toLowerCase()}`} value={incident.status} onChange={(event) => updateStatus(incident._id, event.target.value)}>{statusOptions.map((status) => <option key={status}>{status}</option>)}</select></div><div className="time-cell"><Clock3 size={14} />{relativeTime(incident.updatedAt)}</div></article>)}
            </div>
            <div className="panel-footer"><span>Showing <b>{visibleIncidents.length}</b> of <b>{incidents.length}</b> incidents</span><span className="footer-status"><span className="online-dot" /> API connected when data loads</span></div>
          </section>
          <footer className="page-footer"><span>SignalDesk <span>·</span> Incident response, made clearer.</span><span>Built for calm under pressure <span className="footer-heart">✦</span></span></footer>
        </div>
      </main>

      {modalOpen && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setModalOpen(false)}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><span className="eyebrow">INCIDENT INTAKE</span><h2 id="modal-title">Create an incident</h2><p>Capture the signal. Your team can take it from here.</p></div><button className="icon-button close-button" onClick={() => setModalOpen(false)} aria-label="Close"><X size={19} /></button></div><form onSubmit={createIncident}><label className="field-label">Incident title<input autoFocus maxLength="100" required placeholder="e.g. Elevated API latency" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label><label className="field-label">Affected service<input maxLength="60" required placeholder="e.g. Payments API" value={form.service} onChange={(event) => setForm({ ...form, service: event.target.value })} /></label><label className="field-label">Severity<select value={form.severity} onChange={(event) => setForm({ ...form, severity: event.target.value })}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label><label className="field-label">What’s happening? <span className="optional">Optional</span><textarea maxLength="500" rows="3" placeholder="Add a short description or first observation…" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Creating…' : <><Plus size={16} /> Create incident</>}</button></div></form></section></div>}
    </div>
  );
}

export default App;
