import React, { useEffect, useState } from 'react';
import { Calendar, RefreshCw, XCircle } from 'lucide-react';
import { appointmentService, departmentService, doctorService } from '../../services/hospitalService';
import type { Appointment, Department, Doctor, PaginationMeta, TimeSlot } from '../../types';
import { DataTable, type Column } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { SearchFilterBar } from '../../components/SearchFilterBar';
import { Pagination } from '../../components/Pagination';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { useToast } from '../../contexts/ToastContext';
import { formatDate, getErrorMessage } from '../../utils/format';

export const AdminAppointmentsPage: React.FC = () => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);

  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newSlots, setNewSlots] = useState<TimeSlot[]>([]);
  const [newSlot, setNewSlot] = useState('');
  const [saving, setSaving] = useState(false);

  const { showToast } = useToast();

  useEffect(() => {
    Promise.all([departmentService.list(true), doctorService.list({ include_inactive: true })]).then(
      ([depts, docs]) => {
        setDepartments(depts);
        setDoctors(docs);
      }
    );
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const res = await appointmentService.list({
        paginate: true,
        page,
        per_page: 15,
        search: search || undefined,
        status: status || undefined,
        department_id: departmentId || undefined,
        doctor_id: doctorId || undefined,
        date: date || undefined,
      });
      setAppointments(res.data);
      setMeta(res.meta || null);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [page, status, departmentId, doctorId, date]);

  const openReschedule = async (appt: Appointment) => {
    setRescheduleTarget(appt);
    setNewDate(appt.appointment_date);
    setNewSlot('');
    const res = await doctorService.getSlots(appt.doctor_id, appt.appointment_date);
    setNewSlots(res.slots || []);
  };

  const handleDateChangeForReschedule = async (d: string) => {
    setNewDate(d);
    setNewSlot('');
    if (!rescheduleTarget || !d) return;
    const res = await doctorService.getSlots(rescheduleTarget.doctor_id, d);
    setNewSlots(res.slots || []);
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !newDate || !newSlot) return;
    setSaving(true);
    try {
      await appointmentService.reschedule(rescheduleTarget.id, newDate, newSlot);
      showToast('Appointment rescheduled successfully.', 'success');
      setRescheduleTarget(null);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setSaving(true);
    try {
      await appointmentService.cancel(cancelTarget.id, 'Cancelled by hospital administrator');
      showToast('Appointment cancelled.', 'info');
      setCancelTarget(null);
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<Appointment>[] = [
    {
      key: 'code',
      header: 'Booking ID',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.appointment_code}</span>,
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{r.patient_name}</p>
          <p className="text-xs text-slate-500">{r.patient_code}</p>
        </div>
      ),
    },
    {
      key: 'doctor',
      header: 'Doctor & Dept',
      render: (r) => (
        <div>
          <p className="font-medium">{r.doctor_name}</p>
          <p className="text-xs text-slate-500">{r.department_name}</p>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date & Time',
      render: (r) => (
        <div>
          <p className="font-medium">{formatDate(r.appointment_date)}</p>
          <p className="text-xs text-slate-500">{r.time_slot}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) =>
        ['Pending', 'Confirmed', 'Checked-In'].includes(r.status) ? (
          <div className="flex items-center gap-1.5">
            <button onClick={() => openReschedule(r)} className="btn-secondary text-xs px-2.5 py-1">
              <RefreshCw className="h-3 w-3" /> Reschedule
            </button>
            <button
              onClick={() => setCancelTarget(r)}
              className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
              title="Cancel"
            >
              <XCircle className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Calendar className="h-5 w-5 text-sky-600" />
          Hospital Appointment Management
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Search, filter, reschedule, and oversee all appointments across departments.
        </p>
      </div>

      <div className="card p-4 space-y-3">
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search patient name, appointment ID, symptoms..."
        >
          <button onClick={() => { setPage(1); load(); }} className="btn-primary text-xs">
            Apply Search
          </button>
        </SearchFilterBar>
        <div className="flex flex-wrap gap-2.5">
          <input type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1); }} className="input-field w-auto text-xs" />
          <select value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }} className="input-field w-auto text-xs">
            <option value="">All Departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={doctorId} onChange={(e) => { setDoctorId(e.target.value); setPage(1); }} className="input-field w-auto text-xs">
            <option value="">All Doctors</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input-field w-auto text-xs">
            <option value="">All Statuses</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Pending">Pending</option>
            <option value="Checked-In">Checked-In</option>
            <option value="In Consultation">In Consultation</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        <DataTable data={appointments} columns={columns} keyExtractor={(r) => r.id} loading={loading} />
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        loading={saving}
        danger
        title="Cancel Appointment"
        description={`Cancel ${cancelTarget?.appointment_code} for ${cancelTarget?.patient_name}?`}
        confirmLabel="Cancel Appointment"
      />

      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={`Reschedule ${rescheduleTarget?.appointment_code}`}
        subtitle={`${rescheduleTarget?.patient_name} with ${rescheduleTarget?.doctor_name}`}
      >
        <form onSubmit={handleRescheduleSubmit} className="space-y-4">
          <div>
            <label className="label-text">New Date</label>
            <input
              type="date"
              min={new Date().toISOString().split('T')[0]}
              value={newDate}
              onChange={(e) => handleDateChangeForReschedule(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label-text">Available Slot</label>
            <select value={newSlot} onChange={(e) => setNewSlot(e.target.value)} className="input-field" required>
              <option value="">Select available slot</option>
              {newSlots
                .filter((s) => s.is_available)
                .map((s) => (
                  <option key={s.time_slot} value={s.time_slot}>
                    {s.time_slot}
                  </option>
                ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRescheduleTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving || !newSlot} className="btn-primary">
              {saving ? 'Updating...' : 'Confirm Reschedule'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
