import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, FileDown, XCircle } from 'lucide-react';
import { appointmentService, queueService } from '../../services/hospitalService';
import type { Appointment } from '../../types';
import { DataTable, type Column } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { SearchFilterBar } from '../../components/SearchFilterBar';
import { ConfirmDialog } from '../../components/Modal';
import { AppointmentReceiptModal } from '../../components/AppointmentReceiptModal';
import { useToast } from '../../contexts/ToastContext';
import { formatDate, getErrorMessage } from '../../utils/format';

export const PatientAppointmentsPage: React.FC = () => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [receiptTarget, setReceiptTarget] = useState<Appointment | null>(null);

  const { showToast } = useToast();
  const todayIso = new Date().toISOString().split('T')[0];

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const res = await appointmentService.list({
        search: search || undefined,
        status: statusFilter || undefined,
      });
      setAppointments(res.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAppointments();
  }, [statusFilter]);

  const handleCheckIn = async (appt: Appointment) => {
    try {
      const q = await queueService.checkIn(appt.id);
      showToast(`Checked in! Token: ${q.token_display} (Est. wait: ${q.estimated_wait_minutes} mins)`, 'success');
      loadAppointments();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await appointmentService.cancel(cancelTarget.id, 'Cancelled by patient via portal');
      showToast('Appointment cancelled.', 'info');
      setCancelTarget(null);
      loadAppointments();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setCancelling(false);
    }
  };

  const filtered = appointments.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      a.appointment_code.toLowerCase().includes(q) ||
      (a.doctor_name || '').toLowerCase().includes(q) ||
      (a.department_name || '').toLowerCase().includes(q)
    );
  });

  const columns: Column<Appointment>[] = [
    {
      key: 'code',
      header: 'Booking ID',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold text-navy-900 dark:text-sky-300">{row.appointment_code}</p>
          <p className="text-xs text-slate-400">{row.visit_type}</p>
        </div>
      ),
    },
    {
      key: 'doctor',
      header: 'Doctor & Department',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{row.doctor_name}</p>
          <p className="text-xs text-slate-500">
            {row.department_name} • Room {row.doctor_room || 'OPD'}
          </p>
        </div>
      ),
    },
    {
      key: 'datetime',
      header: 'Schedule',
      render: (row) => (
        <div>
          <p className="font-medium">{formatDate(row.appointment_date)}</p>
          <p className="text-xs text-slate-500">{row.time_slot}</p>
        </div>
      ),
    },
    {
      key: 'queue',
      header: 'Queue & ETA',
      render: (row) =>
        row.queue_entry ? (
          <div>
            <span className="font-semibold text-sky-700 dark:text-sky-300 text-xs">
              {row.queue_entry.token_display}
            </span>
            <p className="text-[11px] text-slate-500">
              {row.queue_entry.status} • {row.queue_entry.estimated_wait_minutes}m wait
            </p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setReceiptTarget(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            title="View & Download Confirmation"
          >
            <FileDown className="h-4 w-4" />
          </button>

          {row.appointment_date === todayIso && ['Pending', 'Confirmed'].includes(row.status) && (
            <button
              onClick={() => handleCheckIn(row)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-xs font-medium hover:bg-sky-100"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Check In
            </button>
          )}

          {['Pending', 'Confirmed', 'Checked-In'].includes(row.status) && (
            <button
              onClick={() => setCancelTarget(row)}
              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              title="Cancel Appointment"
            >
              <XCircle className="h-4 w-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="h-5 w-5 text-sky-600" />
            My Appointments
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track upcoming consultations, live queue tokens, and visit history.
          </p>
        </div>
      </div>

      <div className="card p-4">
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by booking ID, doctor, or department..."
        >
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-auto min-w-[150px]"
          >
            <option value="">All Statuses</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Checked-In">Checked-In</option>
            <option value="In Consultation">In Consultation</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </SearchFilterBar>
      </div>

      <div className="card overflow-hidden">
        <DataTable
          data={filtered}
          columns={columns}
          keyExtractor={(r) => r.id}
          loading={loading}
          emptyTitle="No appointments found"
          emptyDescription="Book a new appointment or clear your filters."
        />
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        loading={cancelling}
        danger
        title="Cancel Appointment"
        description={`Are you sure you want to cancel appointment ${cancelTarget?.appointment_code} with ${cancelTarget?.doctor_name} on ${cancelTarget?.appointment_date}?`}
        confirmLabel="Yes, Cancel Appointment"
      />

      <AppointmentReceiptModal appointment={receiptTarget} onClose={() => setReceiptTarget(null)} />
    </div>
  );
};
