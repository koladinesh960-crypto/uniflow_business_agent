'use client';

import { useEffect, useState } from 'react';
import api from '../../lib/api';
import LeadFunnel from '../../components/Charts/LeadFunnel';
import { TrendingUp, Plus, RefreshCw, Mail, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const STATUS_COLORS = { NEW: 'badge-blue', CONTACTED: 'badge-purple', QUALIFIED: 'badge-green', PROPOSAL: 'badge-yellow', NEGOTIATION: 'badge-yellow', WON: 'badge-green', LOST: 'badge-red' };
const SCORE_COLOR = (s) => s >= 80 ? 'text-emerald-400' : s >= 60 ? 'text-amber-400' : s >= 40 ? 'text-orange-400' : 'text-red-400';

export default function CRMPage() {
  const [leads, setLeads] = useState([]);
  const [funnel, setFunnel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => { fetchLeads(); fetchFunnel(); }, []);

  const fetchLeads = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const { data } = await api.get('/leads', { params });
      setLeads(data.leads || []);
    } catch (err) { toast.error('Failed to load leads'); } finally { setLoading(false); }
  };

  const fetchFunnel = async () => {
    try { const { data } = await api.get('/analytics/lead-funnel'); setFunnel(data.funnel); } catch (e) {}
  };

  const scoreLead = async (id) => {
    try {
      const { data } = await api.post(`/leads/${id}/score`);
      toast.success(`Lead scored: ${data.scoring.totalScore}/100`);
      fetchLeads();
    } catch (err) { toast.error('Scoring failed'); }
  };

  const draftFollowup = async (id) => {
    try {
      const { data } = await api.post(`/leads/${id}/followup`);
      toast.success(`Follow-up email drafted: ${data.emailContent.subject}`);
    } catch (err) { toast.error('Draft failed'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-7 h-7 text-brand-400" /> Sales Copilot
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">AI-powered lead management and scoring</p>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'Total Leads', value: leads.length, color: 'text-brand-400' },
          { label: 'Qualified', value: leads.filter(l => l.status === 'QUALIFIED').length, color: 'text-emerald-400' },
          { label: 'Won', value: leads.filter(l => l.status === 'WON').length, color: 'text-green-400' },
          { label: 'Avg Score', value: leads.length ? Math.round(leads.reduce((a, l) => a + l.score, 0) / leads.length) : 0, color: 'text-amber-400' },
        ].map((s, i) => (
          <div key={i} className="glass-card p-4 text-center">
            <p className="text-xs text-slate-500">{s.label}</p>
            <p className={clsx('text-2xl font-bold mt-1', s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && fetchLeads()} placeholder="Search leads..." className="input-field pl-10 py-2 text-sm" />
        </div>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); }} className="input-field py-2 text-sm w-40">
          <option value="">All Statuses</option>
          {['NEW','CONTACTED','QUALIFIED','PROPOSAL','NEGOTIATION','WON','LOST'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <button onClick={fetchLeads} className="btn-secondary py-2 px-4 text-sm flex items-center gap-1"><RefreshCw className="w-4 h-4" /> Filter</button>
      </div>

      {/* Leads Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700/30">
                {['Name', 'Company', 'Source', 'Score', 'Status', 'Budget', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/30">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 bg-slate-800/20 rounded animate-pulse" /></td></tr>
                ))
              ) : leads.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No leads found</td></tr>
              ) : leads.map(lead => (
                <tr key={lead.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-100">{lead.name}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{lead.company}</td>
                  <td className="px-4 py-3"><span className="badge-blue">{lead.source}</span></td>
                  <td className="px-4 py-3"><span className={clsx('text-lg font-bold', SCORE_COLOR(lead.score))}>{lead.score}</span></td>
                  <td className="px-4 py-3"><span className={STATUS_COLORS[lead.status] || 'badge-blue'}>{lead.status}</span></td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">₹{(lead.budget || 0).toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => scoreLead(lead.id)} className="p-1.5 rounded-lg hover:bg-brand-500/10 text-brand-400 transition-colors" title="Re-score"><RefreshCw className="w-4 h-4" /></button>
                      <button onClick={() => draftFollowup(lead.id)} className="p-1.5 rounded-lg hover:bg-emerald-500/10 text-emerald-400 transition-colors" title="Draft Follow-up"><Mail className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <LeadFunnel data={funnel} />
    </div>
  );
}
