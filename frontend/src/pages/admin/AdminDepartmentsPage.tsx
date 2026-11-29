import React, { useEffect, useState } from 'react';
import { Building2, Edit, Plus } from 'lucide-react';
import { departmentService } from '../../services/hospitalService';
import type { Department } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { Modal } from '../../components/Modal';
import { DashboardSkeleton } from '../../components/Skeleton';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../utils/format';

export const AdminDepartmentsPage: React.FC = () => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState({ name: '', code: '', floor: '', phone_extension: '', description: '', is_active: true });
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const list = await departmentService.list(true);
      setDepartments(list);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', floor: '', phone_extension: '', description: '', is_active: true });
    setModalOpen(true);
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    setForm({
      name: d.name,
      code: d.code,
      floor: d.floor || '',
      phone_extension: d.phone_extension || '',
      description: d.description || '',
      is_active: d.is_active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await departmentService.update(editing.id, form);
        showToast('Department updated.', 'success');
      } else {
        await departmentService.create(form);
        showToast('Department created.', 'success');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="h-5 w-5 text-sky-600" />
            Department Management
          </h2>
          <p className="text-sm text-slate-500">Organize clinical departments, locations, and staffing stats.</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> New Department
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {departments.map((d) => (
          <div key={d.id} className="card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-mono font-semibold text-sky-600">{d.code}</span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{d.name}</h3>
                </div>
                <StatusBadge status={d.is_active ? 'Active' : 'Inactive'} />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{d.description || 'No description'}</p>
              <p className="text-xs text-slate-500">
                Location: <strong>{d.floor || 'Main'}</strong> • Ext: {d.phone_extension || '—'}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                <strong>{d.doctor_count ?? 0}</strong> Doctors • <strong>{d.appointment_count ?? 0}</strong> Appts
              </span>
              <button onClick={() => openEdit(d)} className="btn-secondary text-xs px-2.5 py-1">
                <Edit className="h-3.5 w-3.5" /> Edit
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Department' : 'Create Department'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Code *</label>
              <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="DERM" className="input-field" />
            </div>
            <div>
              <label className="label-text">Floor / Wing</label>
              <input value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Extension</label>
              <input value={form.phone_extension} onChange={(e) => setForm({ ...form, phone_extension: e.target.value })} className="input-field" />
            </div>
          </div>
          <div>
            <label className="label-text">Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Department Active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Department'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
