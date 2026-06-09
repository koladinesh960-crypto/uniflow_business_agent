'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, TrendingUp, Users, FolderKanban, Receipt, Settings, ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import clsx from 'clsx';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER', 'EMPLOYEE'] },
  { href: '/crm', label: 'CRM / Sales', icon: TrendingUp, roles: ['ADMIN', 'MANAGER', 'EMPLOYEE'] },
  { href: '/hr', label: 'HR / Recruit', icon: Users, roles: ['ADMIN', 'MANAGER'] },
  { href: '/pms', label: 'Projects', icon: FolderKanban, roles: ['ADMIN', 'MANAGER', 'EMPLOYEE'] },
  { href: '/finance', label: 'Finance', icon: Receipt, roles: ['ADMIN', 'MANAGER'] },
  { href: '/admin', label: 'Admin', icon: Settings, roles: ['ADMIN'] },
];

export default function Sidebar({ collapsed, onToggle, userRole }) {
  const pathname = usePathname();

  const visibleItems = NAV_ITEMS.filter(item => item.roles.includes(userRole));

  return (
    <aside className={clsx(
      'fixed left-0 top-0 h-full z-40 glass-sidebar flex flex-col transition-all duration-300',
      collapsed ? 'w-20' : 'w-64'
    )}>
      {/* Brand */}
      <div className="h-16 flex items-center px-4 border-b border-slate-200/50 dark:border-slate-700/30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center flex-shrink-0 shadow-lg shadow-brand-500/20">
            <Zap className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="animate-slide-in">
              <h1 className="text-lg font-extrabold gradient-text">UniFlow</h1>
              <p className="text-[10px] text-slate-400 -mt-1">AI Business Agent</p>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        {visibleItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname?.startsWith(item.href));
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                'flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 group',
                isActive
                  ? 'gradient-bg text-white shadow-lg shadow-brand-500/25'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
              )}
              title={collapsed ? item.label : undefined}
            >
              <Icon className={clsx('w-5 h-5 flex-shrink-0', isActive ? 'text-white' : 'group-hover:scale-110 transition-transform')} />
              {!collapsed && <span className="text-sm font-medium animate-slide-in">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Role Badge & Collapse Toggle */}
      <div className="p-3 border-t border-slate-200/50 dark:border-slate-700/30">
        {!collapsed && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-brand-500/10 text-center">
            <span className="text-xs font-semibold text-brand-400">{userRole}</span>
          </div>
        )}
        <button
          onClick={onToggle}
          className="w-full flex items-center justify-center p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
        >
          {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
        </button>
      </div>
    </aside>
  );
}
