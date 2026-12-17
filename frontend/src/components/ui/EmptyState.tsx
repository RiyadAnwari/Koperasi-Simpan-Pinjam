import React from 'react';
import { Inbox, LucideIcon } from 'lucide-react';

export const EmptyState: React.FC<{
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon: Icon = Inbox, title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
    <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mb-3">
      <Icon className="w-7 h-7" />
    </div>
    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{title}</p>
    {description && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const LoadingBlock: React.FC<{ label?: string }> = ({ label = 'Memuat data dari basis data...' }) => (
  <div className="flex flex-col items-center justify-center py-14 gap-3">
    <div className="w-8 h-8 rounded-full border-3 border-slate-200 border-t-[var(--color-primary)] animate-spin" />
    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
  </div>
);
