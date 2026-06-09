'use client';

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const DEMO_DATA = [
  { name: 'E-Commerce', total: 5, done: 2, remaining: 3, completionPct: 40 },
  { name: 'Banking App', total: 6, done: 1, remaining: 5, completionPct: 17 },
  { name: 'CRM Integration', total: 5, done: 2, remaining: 3, completionPct: 40 },
  { name: 'Analytics', total: 3, done: 0, remaining: 3, completionPct: 0 },
  { name: 'Cloud Migration', total: 4, done: 2, remaining: 2, completionPct: 50 },
];

export default function ProjectBurndown({ data }) {
  const chartData = (data || DEMO_DATA).map(d => ({
    name: d.project || d.name,
    'Completed': d.done || d.completionPct,
    'Remaining': d.remaining || (d.total - d.done),
    'Total': d.total,
  }));

  return (
    <div className="glass-card p-6">
      <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-4">Project Burndown</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <defs>
              <linearGradient id="colorDone" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorRemaining" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
            <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
            <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '12px', color: '#f1f5f9' }} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Area type="monotone" dataKey="Completed" stackId="1" stroke="#10b981" fill="url(#colorDone)" />
            <Area type="monotone" dataKey="Remaining" stackId="1" stroke="#f59e0b" fill="url(#colorRemaining)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
