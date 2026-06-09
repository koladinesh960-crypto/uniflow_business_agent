'use client';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const COLORS = ['#6366f1', '#818cf8', '#a5b4fc', '#c4b5fd', '#d8b4fe', '#22d3ee', '#94a3b8'];

const DEMO_DATA = [
  { stage: 'New', count: 8 },
  { stage: 'Contacted', count: 5 },
  { stage: 'Qualified', count: 4 },
  { stage: 'Proposal', count: 3 },
  { stage: 'Negotiation', count: 2 },
  { stage: 'Won', count: 2 },
];

export default function LeadFunnel({ data }) {
  const chartData = data || DEMO_DATA;

  return (
    <div className="glass-card p-6">
      <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-4">Lead Conversion Funnel</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
            <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 12 }} />
            <YAxis dataKey="stage" type="category" tick={{ fill: '#94a3b8', fontSize: 12 }} width={90} />
            <Tooltip
              contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '12px', color: '#f1f5f9' }}
              cursor={{ fill: 'rgba(99,102,241,0.1)' }}
            />
            <Bar dataKey="count" radius={[0, 8, 8, 0]} maxBarSize={40}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
