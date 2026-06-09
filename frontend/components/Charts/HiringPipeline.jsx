'use client';

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

const COLORS = ['#6366f1', '#818cf8', '#22d3ee', '#f59e0b', '#10b981', '#ef4444', '#94a3b8'];

const DEMO_DATA = [
  { stage: 'New', count: 3 },
  { stage: 'Screening', count: 2 },
  { stage: 'Shortlisted', count: 3 },
  { stage: 'Interview', count: 1 },
  { stage: 'Offered', count: 1 },
  { stage: 'Hired', count: 0 },
];

export default function HiringPipeline({ data }) {
  const chartData = (data || DEMO_DATA).filter(d => d.count > 0);

  return (
    <div className="glass-card p-6">
      <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-4">Hiring Pipeline</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={chartData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={3} dataKey="count" nameKey="stage">
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="transparent" />
              ))}
            </Pie>
            <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '12px', color: '#f1f5f9' }} />
            <Legend wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
