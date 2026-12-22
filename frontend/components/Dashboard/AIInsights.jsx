'use client';

import { TrendingUp, Shield, AlertTriangle } from 'lucide-react';
import clsx from 'clsx';

export default function AIInsights({ insights }) {
  const cards = [
    {
      title: 'Lead Conversion Rate',
      value: `${insights?.conversionRate ?? 0}%`,
      icon: TrendingUp,
      color: insights?.conversionRate >= 20 ? 'text-emerald-400' : 'text-amber-400',
      bg: insights?.conversionRate >= 20 ? 'bg-emerald-500/10' : 'bg-amber-500/10',
      desc: insights?.conversionRate >= 20 ? 'Healthy pipeline' : 'Needs attention'
    },
    {
      title: 'Task Completion',
      value: `${insights?.taskCompletionRate ?? 0}%`,
      icon: Shield,
      color: insights?.taskCompletionRate >= 60 ? 'text-emerald-400' : 'text-amber-400',
      bg: insights?.taskCompletionRate >= 60 ? 'bg-emerald-500/10' : 'bg-amber-500/10',
      desc: `Share of all tasks finished`
    },
    {
      title: 'Project Risk Alerts',
      value: insights?.atRiskProjects ?? 0,
      icon: AlertTriangle,
      color: (insights?.atRiskProjects ?? 0) > 0 ? 'text-red-400' : 'text-emerald-400',
      bg: (insights?.atRiskProjects ?? 0) > 0 ? 'bg-red-500/10' : 'bg-emerald-500/10',
      desc: (insights?.atRiskProjects ?? 0) > 0 ? `${insights.atRiskProjects} of ${insights.totalProjects} projects` : 'All projects healthy'
    }
  ];

  return (
    <div className="glass-card p-6">
      <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
        Performance overview
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cards.map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} className={clsx('p-4 rounded-xl border border-slate-700/20', card.bg)}>
              <div className="flex items-center gap-2 mb-2">
                <Icon className={clsx('w-5 h-5', card.color)} />
                <span className="text-sm text-slate-400">{card.title}</span>
              </div>
              <p className={clsx('text-2xl font-bold', card.color)}>{card.value}</p>
              <p className="text-xs text-slate-500 mt-1">{card.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
