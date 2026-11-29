import React, { useEffect, useState } from 'react';
import { Plus, UserCheck, UserX } from 'lucide-react';
import { adminService } from '../../services/hospitalService';
import type { PaginationMeta, User } from '../../types';
import { DataTable, type Column } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { SearchFilterBar } from '../../components/SearchFilterBar';
import { Pagination } from '../../components/Pagination';
import { Modal } from '../../components/Modal';
import { useToast } from '../../contexts/ToastContext';
import { formatDateTime, getErrorMessage } from '../../utils/format';

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ full_name: '', email: '', password: '', phone: '', role: 'admin' });
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminService.listUsers({ paginate: true, page, role: role || undefined, search: search || undefined });
      setUsers(res.data);
      setMeta(res.meta || null);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page, role]);

  const toggleActive = async (u: User) => {
    try {
      await adminService.updateUser(u.id, { is_active: !u.is_active });
      showToast(`Account ${u.is_active ? 'deactivated' : 'activated'}.`, 'info');
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminService.createUser(form);
      showToast('User account created.', 'success');
      setModalOpen(false);
      setForm({ full_name: '', email: '', password: '', phone: '', role: 'admin' });
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: 'User',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{r.full_name}</p>
          <p className="text-xs text-slate-500">{r.email}</p>
        </div>
      ),
    },
    { key: 'role', header: 'Role', render: (r) => <span className="capitalize font-medium text-xs">{r.role}</span> },
    { key: 'last_login', header: 'Last Login', render: (r) => <span className="text-xs">{formatDateTime(r.last_login_at)}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'Active' : 'Inactive'} /> },
    {
      key: 'actions',
      header: 'Control',
      render: (r) => (
        <button onClick={() => toggleActive(r)} className="btn-secondary text-xs px-2.5 py-1">
          {r.is_active ? (
            <>
              <UserX className="h-3.5 w-3.5 text-rose-600" /> Deactivate
            </>
          ) : (
            <>
              <UserCheck className="h-3.5 w-3.5 text-emerald-600" /> Activate
            </>
          )}
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-sky-600" />
            User & Role Management
          </h2>
          <p className="text-sm text-slate-500">Manage hospital accounts, roles, and access states.</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Create Admin / User
        </button>
      </div>

      <div className="card p-4">
        <SearchFilterBar searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search by name or email...">
          <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="input-field w-auto">
            <option value="">All Roles</option>
            <option value="patient">Patient</option>
            <option value="doctor">Doctor</option>
            <option value="admin">Administrator</option>
          </select>
          <button onClick={() => { setPage(1); load(); }} className="btn-primary text-xs">Filter</button>
        </SearchFilterBar>
      </div>

      <div className="card overflow-hidden">
        <DataTable data={users} columns={columns} keyExtractor={(r) => r.id} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create User Account">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label-text">Full Name *</label>
            <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Email *</label>
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Password * (min 6 chars)</label>
            <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Role *</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="input-field">
              <option value="admin">Administrator</option>
              <option value="patient">Patient</option>
              <option value="doctor">Doctor</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Creating...' : 'Create User'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
