'use client';

import { useEffect, useState } from 'react';
import api from '../../lib/api';
import SummaryCards from '../../components/Dashboard/SummaryCards';
import AIInsights from '../../components/Dashboard/AIInsights';
import LeadFunnel from '../../components/Charts/LeadFunnel';
import RevenueChart from '../../components/Charts/RevenueChart';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [funnel, setFunnel] = useState(null);
  const [revenue, setRevenue] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [dashRes, funnelRes, revRes] = await Promise.all([
          api.get('/analytics/dashboard'),
          api.get('/analytics/lead-funnel'),
          api.get('/analytics/revenue')
        ]);
        setData(dashRes.data);
        setFunnel(funnelRes.data.funnel);
        setRevenue(revRes.data.revenue);
      } catch (err) {
        console.error('Dashboard fetch error:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-4 gap-4">{[...Array(4)].map((_, i) => <div key={i} className="h-28 rounded-2xl bg-slate-800/30" />)}</div>
        <div className="h-48 rounded-2xl bg-slate-800/30" />
        <div className="grid grid-cols-2 gap-4">{[...Array(2)].map((_, i) => <div key={i} className="h-72 rounded-2xl bg-slate-800/30" />)}</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div role="alert" className="glass-card p-6">
        <h1 className="text-xl font-semibold">Dashboard unavailable</h1>
        <p className="my-3">Check that the API is running, then try again.</p>
        <button className="btn-primary" onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Dashboard</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Real-time overview of your business operations</p>
      </div>

      <SummaryCards data={data?.summary} />
      <AIInsights insights={data?.insights} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <LeadFunnel data={funnel} />
        <RevenueChart data={revenue} />
      </div>
    </div>
  );
}
