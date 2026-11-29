import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { adminService } from '../../services/hospitalService';
import type { AuditLog, PaginationMeta } from '../../types';
import { DataTable, type Column } from '../../components/DataTable';
import { SearchFilterBar } from '../../components/SearchFilterBar';
import { Pagination } from '../../components/Pagination';
import { useToast } from '../../contexts/ToastContext';
import { formatDateTime, getErrorMessage } from '../../utils/format';

export const AdminAuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(1);
  const { showToast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminService.listAuditLogs({ page, per_page: 20, action: actionFilter || undefined });
      setLogs(res.data);
      setMeta(res.meta || null);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page]);

  const columns: Column<AuditLog>[] = [
    { key: 'time', header: 'Timestamp', render: (r) => <span className="text-xs whitespace-nowrap">{formatDateTime(r.created_at)}</span> },
    {
      key: 'actor',
      header: 'Actor',
      render: (r) => (
        <div>
          <p className="text-xs font-medium text-slate-900 dark:text-white">{r.actor_email || 'system'}</p>
          <p className="text-[11px] text-slate-400 capitalize">{r.actor_role || 'system'}</p>
        </div>
      ),
    },
    { key: 'action', header: 'Action', render: (r) => <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">{r.action}</span> },
    { key: 'entity', header: 'Target', render: (r) => <span className="text-xs">{r.entity_type} {r.entity_id ? `#${r.entity_id}` : ''}</span> },
    { key: 'details', header: 'Details', render: (r) => <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md">{r.details}</p> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-sky-600" />
          Security & Administrative Audit Logs
        </h2>
        <p className="text-sm text-slate-500">Chronological trail of logins, bookings, clinical updates, and admin actions.</p>
      </div>

      <div className="card p-4">
        <SearchFilterBar searchValue={actionFilter} onSearchChange={setActionFilter} searchPlaceholder="Filter by action (e.g., APPOINTMENT, LOGIN, USER)...">
          <button onClick={() => { setPage(1); load(); }} className="btn-primary text-xs">Apply</button>
        </SearchFilterBar>
      </div>

      <div className="card overflow-hidden">
        <DataTable data={logs} columns={columns} keyExtractor={(r) => r.id} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>
    </div>
  );
};
