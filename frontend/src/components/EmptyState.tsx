import React from 'react';
import { Inbox, AlertTriangle, RefreshCw } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
}> = ({ title, description, icon: Icon = Inbox, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-4">
    <div className="h-12 w-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
      <Icon className="h-6 w-6" />
    </div>
    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
    {description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Unable to load data', message, onRetry }) => (
  <div className="card p-8 flex flex-col items-center justify-center text-center">
    <div className="h-12 w-12 rounded-full bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-3">
      <AlertTriangle className="h-6 w-6" />
    </div>
    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md">{message}</p>
    {onRetry && (
      <button onClick={onRetry} className="btn-secondary mt-4">
        <RefreshCw className="h-4 w-4" />
        Try Again
      </button>
    )}
  </div>
);
