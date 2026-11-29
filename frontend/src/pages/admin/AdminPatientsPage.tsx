import React, { useEffect, useState } from 'react';
import { Edit, Plus, UserCheck, Users, UserX } from 'lucide-react';
import { patientService } from '../../services/hospitalService';
import type { PaginationMeta, Patient } from '../../types';
import { DataTable, type Column } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { SearchFilterBar } from '../../components/SearchFilterBar';
import { Pagination } from '../../components/Pagination';
import { Modal } from '../../components/Modal';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../utils/format';

export const AdminPatientsPage: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    phone: '',
    gender: '',
    blood_group: '',
    allergies: '',
  });
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await patientService.list({ paginate: true, page, per_page: 12, search: search || undefined });
      setPatients(res.data);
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

  const openCreate = () => {
    setEditing(null);
    setForm({ full_name: '', email: '', password: '', phone: '', gender: '', blood_group: '', allergies: '' });
    setModalOpen(true);
  };

  const openEdit = (p: Patient) => {
    setEditing(p);
    setForm({
      full_name: p.full_name,
      email: p.email,
      password: '',
      phone: p.phone || '',
      gender: p.gender || '',
      blood_group: p.blood_group || '',
      allergies: p.allergies || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await patientService.update(editing.id, form);
        showToast('Patient updated.', 'success');
      } else {
        await patientService.create(form);
        showToast('Patient created.', 'success');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (p: Patient) => {
    try {
      await patientService.update(p.id, { is_active: !p.is_active });
      showToast(`Patient account ${p.is_active ? 'deactivated' : 'activated'}.`, 'info');
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const columns: Column<Patient>[] = [
    { key: 'code', header: 'ID', render: (r) => <span className="font-mono text-xs">{r.patient_code}</span> },
    {
      key: 'name',
      header: 'Patient',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{r.full_name}</p>
          <p className="text-xs text-slate-500">{r.email}</p>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', render: (r) => r.phone || '—' },
    { key: 'blood', header: 'Blood', render: (r) => r.blood_group || '—' },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'Active' : 'Inactive'} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button onClick={() => openEdit(r)} className="btn-secondary text-xs px-2.5 py-1">
            <Edit className="h-3.5 w-3.5" /> Edit
          </button>
          <button onClick={() => toggleActive(r)} className="btn-secondary text-xs px-2.5 py-1">
            {r.is_active ? <UserX className="h-3.5 w-3.5 text-rose-600" /> : <UserCheck className="h-3.5 w-3.5 text-emerald-600" />}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="h-5 w-5 text-sky-600" />
            Patient Management
          </h2>
          <p className="text-sm text-slate-500">Add, search, edit, and activate/deactivate patient accounts.</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Patient
        </button>
      </div>

      <div className="card p-4">
        <SearchFilterBar searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search by name, email, phone, or ID...">
          <button onClick={() => { setPage(1); load(); }} className="btn-primary text-xs">Search</button>
        </SearchFilterBar>
      </div>

      <div className="card overflow-hidden">
        <DataTable data={patients} columns={columns} keyExtractor={(r) => r.id} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Patient' : 'Add New Patient'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Full Name *</label>
              <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Email *</label>
              <input type="email" required disabled={Boolean(editing)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
            </div>
            {!editing && (
              <div>
                <label className="label-text">Initial Password</label>
                <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Default: Patient@123" className="input-field" />
              </div>
            )}
            <div>
              <label className="label-text">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Gender</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="input-field">
                <option value="">Select</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="label-text">Blood Group</label>
              <input value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })} placeholder="O+" className="input-field" />
            </div>
          </div>
          <div>
            <label className="label-text">Allergies</label>
            <input value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} className="input-field" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Patient'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
