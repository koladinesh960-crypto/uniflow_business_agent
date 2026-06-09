'use client';

import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const DEMO_DATA = [
  { month: 'Jan', collected: 2500000, due: 750000 },
  { month: 'Feb', collected: 1800000, due: 1200000 },
  { month: 'Mar', collected: 950000, due: 2000000 },
  { month: 'Apr', collected: 1500000, due: 650000 },
  { month: 'May', collected: 0, due: 4600000 },
  { month: 'Jun', collected: 0, due: 2450000 },
];

const formatINR = (value) => `₹${(value / 100000).toFixed(1)}L`;

export default function RevenueChart({ data }) {
  const chartData = data || DEMO_DATA;

  return (
    <div className="glass-card p-6">
      <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-4">Revenue: Collected vs Due</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <defs>
              <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.3} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
            <XAxis dataKey="month" tick={{ fill: '#94a3b8', fontSize: 12 }} />
            <YAxis tickFormatter={formatINR} tick={{ fill: '#94a3b8', fontSize: 12 }} />
            <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '12px', color: '#f1f5f9' }} formatter={(value) => [`₹${value.toLocaleString('en-IN')}`, '']} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="collected" name="Collected" fill="url(#barGrad)" radius={[8, 8, 0, 0]} maxBarSize={50} />
            <Line type="monotone" dataKey="due" name="Due" stroke="#f59e0b" strokeWidth={3} dot={{ fill: '#f59e0b', r: 5 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
