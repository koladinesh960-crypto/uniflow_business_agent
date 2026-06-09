'use client';

import { useEffect, useState } from 'react';
import api from '../../lib/api';
import HiringPipeline from '../../components/Charts/HiringPipeline';
import { Users, Upload, Search as SearchIcon, Star, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const STATUS_COLORS = { NEW: 'badge-blue', SCREENING: 'badge-purple', SHORTLISTED: 'badge-yellow', INTERVIEW: 'badge-green', OFFERED: 'badge-green', HIRED: 'badge-green', REJECTED: 'badge-red' };

export default function HRPage() {
  const [candidates, setCandidates] = useState([]);
  const [pipeline, setPipeline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [screening, setScreening] = useState(false);
  const [jobRole, setJobRole] = useState('React Developer');
  const [jobDesc, setJobDesc] = useState('We are looking for an experienced React Developer with knowledge of TypeScript, Node.js, and modern frontend frameworks.');

  useEffect(() => { fetchCandidates(); fetchPipeline(); }, []);

  const fetchCandidates = async () => {
    try { setLoading(true); const { data } = await api.get('/resumes/candidates'); setCandidates(data.candidates || []); } catch (err) { toast.error('Failed to load candidates'); } finally { setLoading(false); }
  };

  const fetchPipeline = async () => {
    try { const { data } = await api.get('/analytics/hiring-pipeline'); setPipeline(data.pipeline); } catch (e) {}
  };

  const screenResumes = async () => {
    try {
      setScreening(true);
      const { data } = await api.post('/resumes/screen', { jobRole, jobDescription: jobDesc, requiredSkills: ['React', 'JavaScript', 'TypeScript', 'Node.js', 'CSS', 'HTML', 'Git'] });
      toast.success(`Screened ${data.totalScreened} candidates. Top: ${data.ranked[0]?.name}`);
      fetchCandidates();
      fetchPipeline();
    } catch (err) { toast.error('Screening failed'); } finally { setScreening(false); }
  };

  const draftInvite = async (id) => {
    try {
      const { data } = await api.post(`/resumes/candidates/${id}/invite`, { interviewDate: 'Next Monday', interviewTime: '10:00 AM IST' });
      toast.success(`Interview invite drafted for ${data.draft.toAddress}`);
    } catch (err) { toast.error('Draft failed'); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Users className="w-7 h-7 text-emerald-400" /> Recruitment Assistant
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">AI-powered resume screening and candidate ranking</p>
      </div>

      {/* Screening Panel */}
      <div className="glass-card p-6">
        <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-4">📄 AI Resume Screening</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Job Role</label>
            <input value={jobRole} onChange={e => setJobRole(e.target.value)} className="input-field text-sm" placeholder="e.g. React Developer" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Job Description</label>
            <textarea value={jobDesc} onChange={e => setJobDesc(e.target.value)} className="input-field text-sm" rows={2} placeholder="Describe the ideal candidate..." />
          </div>
        </div>
        <button onClick={screenResumes} disabled={screening} className="btn-primary mt-4 flex items-center gap-2 text-sm">
          {screening ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <SearchIcon className="w-4 h-4" />}
          {screening ? 'Screening...' : 'Screen & Rank Candidates'}
        </button>
      </div>

      {/* Candidates Table */}
      <div className="glass-card overflow-hidden">
        <div className="p-4 border-b border-slate-700/30">
          <h3 className="font-semibold text-slate-800 dark:text-slate-100">Candidates ({candidates.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700/30">
                {['Rank', 'Name', 'Score', 'Skills', 'Experience', 'Education', 'Status', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/30">
              {loading ? (
                [...Array(4)].map((_, i) => <tr key={i}><td colSpan={8} className="px-4 py-3"><div className="h-4 bg-slate-800/20 rounded animate-pulse" /></td></tr>)
              ) : candidates.map((c, i) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                  <td className="px-4 py-3 font-bold text-brand-400">#{i + 1}</td>
                  <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-100">{c.name}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 rounded-full bg-slate-700/30 overflow-hidden">
                        <div className={clsx('h-full rounded-full', c.score >= 70 ? 'bg-emerald-500' : c.score >= 40 ? 'bg-amber-500' : 'bg-red-500')} style={{ width: `${c.score}%` }} />
                      </div>
                      <span className="text-sm font-bold text-slate-300">{c.score}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">{(c.skills || []).slice(0, 4).map(s => <span key={s} className="text-[10px] px-1.5 py-0.5 rounded bg-brand-500/10 text-brand-400">{s}</span>)}{(c.skills || []).length > 4 && <span className="text-[10px] text-slate-500">+{c.skills.length - 4}</span>}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{c.experience} yrs</td>
                  <td className="px-4 py-3 text-slate-400 text-xs max-w-[150px] truncate">{c.education}</td>
                  <td className="px-4 py-3"><span className={STATUS_COLORS[c.status] || 'badge-blue'}>{c.status}</span></td>
                  <td className="px-4 py-3">
                    <button onClick={() => draftInvite(c.id)} className="p-1.5 rounded-lg hover:bg-emerald-500/10 text-emerald-400 transition-colors" title="Draft Interview Invite"><Mail className="w-4 h-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <HiringPipeline data={pipeline} />
    </div>
  );
}
