import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PaginationMeta } from '../types';

export const Pagination: React.FC<{
  meta?: PaginationMeta | null;
  onPageChange: (page: number) => void;
}> = ({ meta, onPageChange }) => {
  if (!meta || meta.pages <= 1) return null;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
      <span>
        Showing page <strong className="text-slate-900 dark:text-white">{meta.page}</strong> of{' '}
        <strong className="text-slate-900 dark:text-white">{meta.pages}</strong> ({meta.total} total)
      </span>
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onPageChange(meta.page - 1)}
          disabled={!meta.has_prev}
          className="btn-secondary px-2.5 py-1.5 text-xs"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>
        <button
          onClick={() => onPageChange(meta.page + 1)}
          disabled={!meta.has_next}
          className="btn-secondary px-2.5 py-1.5 text-xs"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
