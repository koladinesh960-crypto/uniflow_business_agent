'use client';

import { useEffect, useState } from 'react';
import api from '../../lib/api';
import RevenueChart from '../../components/Charts/RevenueChart';
import { Receipt, AlertTriangle, Mail, DollarSign } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const STATUS_COLORS = { DRAFT: 'badge-blue', SENT: 'badge-purple', PAID: 'badge-green', OVERDUE: 'badge-red', CANCELLED: 'badge-red' };

export default function FinancePage() {
  const [invoices, setInvoices] = useState([]);
  const [revenue, setRevenue] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchInvoices(); fetchRevenue(); }, []);

  const fetchInvoices = async () => {
    try { setLoading(true); const { data } = await api.get('/invoices'); setInvoices(data.invoices || []); } catch (err) { toast.error('Failed to load invoices'); } finally { setLoading(false); }
  };

  const fetchRevenue = async () => {
    try { const { data } = await api.get('/analytics/revenue'); setRevenue(data.revenue); } catch (e) {}
  };

  const draftFollowup = async (id) => {
    try {
      const { data } = await api.post(`/invoices/${id}/followup`);
      toast.success(`Payment follow-up drafted: ${data.emailContent.subject}`);
    } catch (err) { toast.error('Draft failed'); }
  };

  const overdueTotal = invoices.filter(i => i.status === 'OVERDUE').reduce((sum, i) => sum + i.amount, 0);
  const paidTotal = invoices.filter(i => i.status === 'PAID').reduce((sum, i) => sum + i.amount, 0);
  const pendingTotal = invoices.filter(i => ['SENT', 'DRAFT'].includes(i.status)).reduce((sum, i) => sum + i.amount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Receipt className="w-7 h-7 text-amber-400" /> Invoice Follow-up Agent
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Track payments, detect overdue invoices, and automate follow-ups</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Collected', value: `₹${paidTotal.toLocaleString('en-IN')}`, color: 'text-emerald-400', icon: DollarSign },
          { label: 'Pending', value: `₹${pendingTotal.toLocaleString('en-IN')}`, color: 'text-amber-400', icon: Receipt },
          { label: 'Overdue', value: `₹${overdueTotal.toLocaleString('en-IN')}`, color: 'text-red-400', icon: AlertTriangle },
        ].map((s, i) => {
          const Icon = s.icon;
          return (
            <div key={i} className="glass-card p-5">
              <div className="flex items-center gap-2 mb-1"><Icon className={clsx('w-5 h-5', s.color)} /><span className="text-sm text-slate-500">{s.label}</span></div>
              <p className={clsx('text-2xl font-bold', s.color)}>{s.value}</p>
            </div>
          );
        })}
      </div>

      {/* Overdue Alert */}
      {invoices.some(i => i.status === 'OVERDUE') && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20">
          <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0" />
          <p className="text-sm text-red-300">{invoices.filter(i => i.status === 'OVERDUE').length} invoice(s) are overdue. Total: ₹{overdueTotal.toLocaleString('en-IN')}</p>
        </div>
      )}

      {/* Invoice Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700/30">
                {['Invoice #', 'Client', 'Amount', 'Due Date', 'Status', 'Reminders', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/30">
              {loading ? [...Array(5)].map((_, i) => <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 bg-slate-800/20 rounded animate-pulse" /></td></tr>)
              : invoices.map(inv => (
                <tr key={inv.id} className={clsx('hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors', inv.status === 'OVERDUE' && 'bg-red-500/5')}>
                  <td className="px-4 py-3 font-mono font-medium text-slate-800 dark:text-slate-100">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{inv.clientName}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-100">₹{inv.amount.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3 text-slate-400">{new Date(inv.dueDate).toLocaleDateString('en-IN')}</td>
                  <td className="px-4 py-3"><span className={STATUS_COLORS[inv.status]}>{inv.status}</span></td>
                  <td className="px-4 py-3 text-slate-400">{inv.reminderCount || 0}</td>
                  <td className="px-4 py-3">
                    {inv.status !== 'PAID' && inv.status !== 'CANCELLED' && (
                      <button onClick={() => draftFollowup(inv.id)} className="p-1.5 rounded-lg hover:bg-amber-500/10 text-amber-400 transition-colors" title="Draft Follow-up"><Mail className="w-4 h-4" /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <RevenueChart data={revenue} />
    </div>
  );
}
