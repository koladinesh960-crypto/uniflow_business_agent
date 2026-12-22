'use client';

import { TrendingUp, Users, FolderKanban, AlertTriangle } from 'lucide-react';
import clsx from 'clsx';

const CARD_CONFIGS = [
  { key: 'leadsToday', label: 'Leads Today', icon: TrendingUp, color: 'from-blue-500 to-indigo-600', shadow: 'shadow-blue-500/20' },
  { key: 'openPositions', label: 'Active Candidates', icon: Users, color: 'from-emerald-500 to-teal-600', shadow: 'shadow-emerald-500/20' },
  { key: 'activeProjects', label: 'Active Projects', icon: FolderKanban, color: 'from-purple-500 to-violet-600', shadow: 'shadow-purple-500/20' },
  { key: 'overdueInvoices', label: 'Overdue Invoices', icon: AlertTriangle, color: 'from-orange-500 to-red-600', shadow: 'shadow-orange-500/20' },
];

export default function SummaryCards({ data }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {CARD_CONFIGS.map((config, index) => {
        const Icon = config.icon;
        const value = data?.[config.key] ?? '—';

        return (
          <div
            key={config.key}
            className={clsx('glass-card-hover p-5 animate-slide-up')}
            style={{ animationDelay: `${index * 100}ms` }}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">{config.label}</p>
                <p className="text-3xl font-bold text-slate-800 dark:text-white mt-1">{value}</p>
              </div>
              <div className={clsx('w-12 h-12 rounded-xl bg-gradient-to-br flex items-center justify-center shadow-lg', config.color, config.shadow)}>
                <Icon className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
