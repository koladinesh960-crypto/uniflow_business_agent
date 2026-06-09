'use client';

import { useEffect, useState } from 'react';
import api from '../../lib/api';
import ProjectBurndown from '../../components/Charts/ProjectBurndown';
import { FolderKanban, AlertTriangle, FileText, ChevronDown, ChevronUp } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const HEALTH_BADGE = { GREEN: 'badge-green', YELLOW: 'badge-yellow', RED: 'badge-red' };
const HEALTH_EMOJI = { GREEN: '🟢', YELLOW: '🟡', RED: '🔴' };
const STATUS_COLORS = { TODO: 'badge-blue', IN_PROGRESS: 'badge-yellow', IN_REVIEW: 'badge-purple', DONE: 'badge-green' };

export default function PMSPage() {
  const [projects, setProjects] = useState([]);
  const [burndown, setBurndown] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => { fetchProjects(); fetchBurndown(); }, []);

  const fetchProjects = async () => {
    try { setLoading(true); const { data } = await api.get('/projects'); setProjects(data.projects || []); } catch (err) { toast.error('Failed to load projects'); } finally { setLoading(false); }
  };

  const fetchBurndown = async () => {
    try { const { data } = await api.get('/analytics/project-burndown'); setBurndown(data.burndown); } catch (e) {}
  };

  const analyzeHealth = async (id) => {
    try {
      const { data } = await api.get(`/projects/${id}/health`);
      toast.success(`Health: ${data.analysis.health} | ${data.analysis.risks.length} risk(s)`);
      fetchProjects();
    } catch (err) { toast.error('Analysis failed'); }
  };

  const generateReport = async (id) => {
    try {
      const { data } = await api.post(`/projects/${id}/report`);
      toast.success('Report generated and email drafted!');
    } catch (err) { toast.error('Report generation failed'); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <FolderKanban className="w-7 h-7 text-purple-400" /> Project Risk Agent
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Monitor deadlines, budgets, and resource allocation</p>
      </div>

      {/* Alert Banner */}
      {projects.some(p => p.health === 'RED') && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 animate-fade-in">
          <AlertTriangle className="w-5 h-5 text-red-400" />
          <p className="text-sm text-red-300">{projects.filter(p => p.health === 'RED').length} project(s) are at critical risk and need immediate attention.</p>
        </div>
      )}

      {/* Project Cards */}
      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          [...Array(3)].map((_, i) => <div key={i} className="h-32 rounded-2xl bg-slate-800/20 animate-pulse" />)
        ) : projects.map(project => {
          const isExpanded = expandedId === project.id;
          const ts = project.taskSummary || {};
          const budgetPct = project.budget > 0 ? Math.round((project.spent / project.budget) * 100) : 0;

          return (
            <div key={project.id} className="glass-card overflow-hidden">
              <div className="p-5 cursor-pointer hover:bg-slate-50/5 transition-colors" onClick={() => setExpandedId(isExpanded ? null : project.id)}>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-lg">{HEALTH_EMOJI[project.health]}</span>
                      <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">{project.name}</h3>
                      <span className={HEALTH_BADGE[project.health]}>{project.health}</span>
                      <span className="badge-blue">{project.status}</span>
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-1">{project.description}</p>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    <button onClick={(e) => { e.stopPropagation(); analyzeHealth(project.id); }} className="btn-secondary py-1.5 px-3 text-xs">Analyze</button>
                    <button onClick={(e) => { e.stopPropagation(); generateReport(project.id); }} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1"><FileText className="w-3 h-3" />Report</button>
                    {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
                  </div>
                </div>

                {/* Progress Bars */}
                <div className="grid grid-cols-3 gap-4 mt-4">
                  <div>
                    <div className="flex justify-between text-xs text-slate-500 mb-1"><span>Tasks</span><span>{ts.done || 0}/{ts.total || 0}</span></div>
                    <div className="w-full h-2 rounded-full bg-slate-700/30"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${ts.total ? (ts.done / ts.total * 100) : 0}%` }} /></div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-slate-500 mb-1"><span>Budget</span><span>{budgetPct}%</span></div>
                    <div className="w-full h-2 rounded-full bg-slate-700/30"><div className={clsx('h-full rounded-full transition-all', budgetPct > 100 ? 'bg-red-500' : budgetPct > 80 ? 'bg-amber-500' : 'bg-brand-500')} style={{ width: `${Math.min(100, budgetPct)}%` }} /></div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-slate-500 mb-1"><span>Overdue</span><span className={ts.overdue > 0 ? 'text-red-400' : ''}>{ts.overdue || 0} tasks</span></div>
                    <div className="w-full h-2 rounded-full bg-slate-700/30"><div className="h-full rounded-full bg-red-500 transition-all" style={{ width: `${ts.total ? (ts.overdue / ts.total * 100) : 0}%` }} /></div>
                  </div>
                </div>
              </div>

              {/* Expanded Tasks */}
              {isExpanded && project.tasks && (
                <div className="px-5 pb-5 border-t border-slate-700/20 pt-4">
                  <h4 className="text-sm font-semibold text-slate-400 mb-3">Tasks ({project.tasks.length})</h4>
                  <div className="space-y-2">
                    {project.tasks.map(task => (
                      <div key={task.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-800/30">
                        <div className="flex items-center gap-3">
                          <span className={STATUS_COLORS[task.status] || 'badge-blue'}>{task.status.replace('_', ' ')}</span>
                          <span className="text-sm text-slate-200">{task.title}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span>{task.priority}</span>
                          {task.dueDate && <span className={new Date(task.dueDate) < new Date() && task.status !== 'DONE' ? 'text-red-400' : ''}>{new Date(task.dueDate).toLocaleDateString('en-IN')}</span>}
                          {task.assignee && <span className="text-brand-400">{task.assignee.name}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ProjectBurndown data={burndown} />
    </div>
  );
}
