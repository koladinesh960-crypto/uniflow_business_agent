'use client';

import { useEffect, useState } from 'react';
import api from '../../lib/api';
import { Settings, Shield, Clock, User } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const ROLE_COLORS = { ADMIN: 'badge-red', MANAGER: 'badge-yellow', EMPLOYEE: 'badge-blue' };

export default function AdminPage() {
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(true);
  const [tab, setTab] = useState('users');
  const [moduleFilter, setModuleFilter] = useState('');

  useEffect(() => { fetchUsers(); fetchLogs(); }, []);

  const fetchUsers = async () => {
    try { const { data } = await api.get('/auth/users'); setUsers(data.users || []); } catch (err) { toast.error('Failed to load users'); } finally { setLoading(false); }
  };

  const fetchLogs = async () => {
    try {
      setLogsLoading(true);
      const params = {};
      if (moduleFilter) params.module = moduleFilter;
      const { data } = await api.get('/audit/logs', { params });
      setLogs(data.logs || []);
    } catch (err) { toast.error('Failed to load audit logs'); } finally { setLogsLoading(false); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Settings className="w-7 h-7 text-slate-400" /> Admin Panel
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">User management and audit trail</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl bg-slate-800/30 w-fit">
        {[{ key: 'users', label: 'Users', icon: User }, { key: 'audit', label: 'Audit Logs', icon: Shield }].map(t => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={clsx('flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all', tab === t.key ? 'gradient-bg text-white shadow' : 'text-slate-400 hover:text-slate-200')}>
              <Icon className="w-4 h-4" />{t.label}
            </button>
          );
        })}
      </div>

      {/* Users Tab */}
      {tab === 'users' && (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-700/30">
              {['Name', 'Email', 'Role', 'Department', 'Status', 'Joined'].map(h => <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">{h}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-slate-800/30">
              {users.map(u => (
                <tr key={u.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-slate-100">{u.name}</td>
                  <td className="px-4 py-3 text-slate-400">{u.email}</td>
                  <td className="px-4 py-3"><span className={ROLE_COLORS[u.role]}>{u.role}</span></td>
                  <td className="px-4 py-3 text-slate-400">{u.department || '—'}</td>
                  <td className="px-4 py-3"><span className={u.isActive ? 'badge-green' : 'badge-red'}>{u.isActive ? 'Active' : 'Inactive'}</span></td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{new Date(u.createdAt).toLocaleDateString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Audit Logs Tab */}
      {tab === 'audit' && (
        <>
          <div className="flex items-center gap-3">
            <select value={moduleFilter} onChange={e => { setModuleFilter(e.target.value); }} className="input-field py-2 text-sm w-40">
              <option value="">All Modules</option>
              {['AUTH', 'CRM', 'HRMS', 'PMS', 'FINANCE', 'SYSTEM'].map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <button onClick={fetchLogs} className="btn-secondary py-2 px-4 text-sm">Filter</button>
          </div>

          <div className="glass-card overflow-hidden">
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-900/90 backdrop-blur-sm"><tr className="border-b border-slate-700/30">
                  {['Timestamp', 'User', 'Role', 'Action', 'Module', 'AI', 'Details'].map(h => <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase">{h}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-slate-800/30">
                  {logsLoading ? [...Array(5)].map((_, i) => <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 bg-slate-800/20 rounded animate-pulse" /></td></tr>)
                  : logs.map(log => (
                    <tr key={log.id} className="hover:bg-slate-800/20 transition-colors">
                      <td className="px-4 py-2 text-xs text-slate-500 whitespace-nowrap"><Clock className="w-3 h-3 inline mr-1" />{new Date(log.timestamp).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-2 text-slate-300 text-xs">{log.user?.name || '—'}</td>
                      <td className="px-4 py-2"><span className={ROLE_COLORS[log.userRole] || 'badge-blue'}>{log.userRole || '—'}</span></td>
                      <td className="px-4 py-2 text-slate-200 text-xs font-mono">{log.action}</td>
                      <td className="px-4 py-2"><span className="badge-purple">{log.module}</span></td>
                      <td className="px-4 py-2">{log.aiGenerated ? <span className="text-brand-400 text-xs">🤖 AI</span> : <span className="text-slate-600 text-xs">Manual</span>}</td>
                      <td className="px-4 py-2 text-xs text-slate-500 max-w-[200px] truncate">{log.explainability || (log.details ? JSON.stringify(JSON.parse(log.details || '{}')).substring(0, 80) : '—')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
