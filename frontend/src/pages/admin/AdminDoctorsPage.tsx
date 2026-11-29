import React, { useEffect, useState } from 'react';
import { CalendarClock, Edit, Plus, Stethoscope, UserCheck, UserX } from 'lucide-react';
import { departmentService, doctorService } from '../../services/hospitalService';
import type { Department, Doctor, DoctorAvailability } from '../../types';
import { DataTable, type Column } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { SearchFilterBar } from '../../components/SearchFilterBar';
import { Modal } from '../../components/Modal';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../utils/format';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const AdminDoctorsPage: React.FC = () => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Doctor | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    phone: '',
    department_id: 0,
    specialization: '',
    qualification: '',
    room_number: '',
    experience_years: 5,
    consultation_fee: 500,
    avg_consultation_minutes: 15,
  });

  const [scheduleDoc, setScheduleDoc] = useState<Doctor | null>(null);
  const [scheduleWindows, setScheduleWindows] = useState<DoctorAvailability[]>([]);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const [docs, depts] = await Promise.all([
        doctorService.list({ include_inactive: true }),
        departmentService.list(true),
      ]);
      setDoctors(docs);
      setDepartments(depts);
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
    setForm({
      full_name: '',
      email: '',
      password: '',
      phone: '',
      department_id: departments[0]?.id || 0,
      specialization: '',
      qualification: 'MBBS, MD',
      room_number: 'OPD-101',
      experience_years: 5,
      consultation_fee: 600,
      avg_consultation_minutes: 15,
    });
    setModalOpen(true);
  };

  const openEdit = (d: Doctor) => {
    setEditing(d);
    setForm({
      full_name: d.full_name,
      email: d.email,
      password: '',
      phone: d.phone || '',
      department_id: d.department_id,
      specialization: d.specialization,
      qualification: d.qualification || '',
      room_number: d.room_number || '',
      experience_years: d.experience_years,
      consultation_fee: d.consultation_fee,
      avg_consultation_minutes: d.avg_consultation_minutes,
    });
    setModalOpen(true);
  };

  const openSchedule = (d: Doctor) => {
    setScheduleDoc(d);
    const fullWeek = DAYS.map((_, idx) => {
      const match = d.availabilities?.find((a) => a.day_of_week === idx);
      return (
        match || {
          day_of_week: idx,
          start_time: '09:00',
          end_time: '17:00',
          slot_duration_minutes: 30,
          is_active: idx < 6,
        }
      );
    });
    setScheduleWindows(fullWeek);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await doctorService.update(editing.id, form);
        showToast('Doctor updated.', 'success');
      } else {
        await doctorService.create(form);
        showToast('Doctor added.', 'success');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleDoc) return;
    setSaving(true);
    try {
      await doctorService.updateAvailability(
        scheduleDoc.id,
        scheduleWindows.filter((w) => w.is_active)
      );
      showToast('Doctor schedule updated.', 'success');
      setScheduleDoc(null);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (d: Doctor) => {
    try {
      await doctorService.update(d.id, { is_active: !d.is_active });
      showToast(`Doctor ${d.is_active ? 'deactivated' : 'activated'}.`, 'info');
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const filtered = doctors.filter((d) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      d.full_name.toLowerCase().includes(q) ||
      d.specialization.toLowerCase().includes(q) ||
      d.department_name.toLowerCase().includes(q)
    );
  });

  const columns: Column<Doctor>[] = [
    {
      key: 'name',
      header: 'Doctor',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{r.full_name}</p>
          <p className="text-xs text-slate-500">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'dept',
      header: 'Department & Specialty',
      render: (r) => (
        <div>
          <p className="font-medium">{r.department_name}</p>
          <p className="text-xs text-slate-500">{r.specialization}</p>
        </div>
      ),
    },
    { key: 'room', header: 'Room', render: (r) => r.room_number || '—' },
    { key: 'fee', header: 'Fee', render: (r) => `₹${r.consultation_fee}` },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'Active' : 'Inactive'} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button onClick={() => openEdit(r)} className="btn-secondary text-xs px-2.5 py-1">
            <Edit className="h-3.5 w-3.5" /> Edit
          </button>
          <button onClick={() => openSchedule(r)} className="btn-secondary text-xs px-2.5 py-1" title="Manage Schedule">
            <CalendarClock className="h-3.5 w-3.5" />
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
            <Stethoscope className="h-5 w-5 text-sky-600" />
            Doctor Management
          </h2>
          <p className="text-sm text-slate-500">Manage specialist profiles, departments, schedules, and account status.</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" /> Add Doctor
        </button>
      </div>

      <div className="card p-4">
        <SearchFilterBar searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search doctors, specialties, departments..." />
      </div>

      <div className="card overflow-hidden">
        <DataTable data={filtered} columns={columns} keyExtractor={(r) => r.id} loading={loading} />
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Doctor' : 'Add New Doctor'} maxWidth="xl">
        <form onSubmit={handleSaveDoctor} className="space-y-4">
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
                <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Default: Doctor@123" className="input-field" />
              </div>
            )}
            <div>
              <label className="label-text">Department *</label>
              <select value={form.department_id} onChange={(e) => setForm({ ...form, department_id: Number(e.target.value) })} className="input-field">
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Specialization *</label>
              <input required value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Qualification</label>
              <input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Room Number</label>
              <input value={form.room_number} onChange={(e) => setForm({ ...form, room_number: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Consultation Fee (₹)</label>
              <input type="number" value={form.consultation_fee} onChange={(e) => setForm({ ...form, consultation_fee: Number(e.target.value) })} className="input-field" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Doctor'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(scheduleDoc)} onClose={() => setScheduleDoc(null)} title={`Schedule — ${scheduleDoc?.full_name}`} maxWidth="xl">
        <form onSubmit={handleSaveSchedule} className="space-y-3">
          {scheduleWindows.map((w, idx) => (
            <div key={w.day_of_week} className="grid grid-cols-4 gap-2 items-center p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <label className="flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={w.is_active}
                  onChange={(e) => {
                    const c = [...scheduleWindows];
                    c[idx].is_active = e.target.checked;
                    setScheduleWindows(c);
                  }}
                />
                {DAYS[w.day_of_week]}
              </label>
              <input
                type="time"
                disabled={!w.is_active}
                value={w.start_time}
                onChange={(e) => {
                  const c = [...scheduleWindows];
                  c[idx].start_time = e.target.value;
                  setScheduleWindows(c);
                }}
                className="input-field text-xs"
              />
              <input
                type="time"
                disabled={!w.is_active}
                value={w.end_time}
                onChange={(e) => {
                  const c = [...scheduleWindows];
                  c[idx].end_time = e.target.value;
                  setScheduleWindows(c);
                }}
                className="input-field text-xs"
              />
              <select
                disabled={!w.is_active}
                value={w.slot_duration_minutes}
                onChange={(e) => {
                  const c = [...scheduleWindows];
                  c[idx].slot_duration_minutes = Number(e.target.value);
                  setScheduleWindows(c);
                }}
                className="input-field text-xs"
              >
                <option value={15}>15m</option>
                <option value={20}>20m</option>
                <option value={30}>30m</option>
                <option value={45}>45m</option>
              </select>
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setScheduleDoc(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Schedule'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
