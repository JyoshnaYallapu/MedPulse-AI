import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, FileEdit, Play } from 'lucide-react';
import { appointmentService } from '../../services/hospitalService';
import type { Appointment } from '../../types';
import { DataTable, type Column } from '../../components/DataTable';
import { StatusBadge } from '../../components/StatusBadge';
import { SearchFilterBar } from '../../components/SearchFilterBar';
import { ConsultationModal } from '../../components/ConsultationModal';
import { useToast } from '../../contexts/ToastContext';
import { formatDate, getErrorMessage } from '../../utils/format';

export const DoctorAppointmentsPage: React.FC = () => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const { showToast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await appointmentService.list({
        status: statusFilter || undefined,
        date: dateFilter || undefined,
      });
      setAppointments(res.data);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter, dateFilter]);

  const runAction = async (id: number, action: 'check_in' | 'start_consultation' | 'complete') => {
    try {
      await appointmentService.workflow(id, action);
      showToast('Status updated', 'success');
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const filtered = appointments.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (a.patient_name || '').toLowerCase().includes(q) ||
      a.appointment_code.toLowerCase().includes(q) ||
      (a.symptoms || '').toLowerCase().includes(q)
    );
  });

  const columns: Column<Appointment>[] = [
    {
      key: 'code',
      header: 'ID',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.appointment_code}</span>,
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{r.patient_name}</p>
          <p className="text-xs text-slate-500">{r.patient_code} • {r.patient_phone}</p>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date & Slot',
      render: (r) => (
        <div>
          <p className="font-medium">{formatDate(r.appointment_date)}</p>
          <p className="text-xs text-slate-500">{r.time_slot}</p>
        </div>
      ),
    },
    {
      key: 'symptoms',
      header: 'Symptoms',
      render: (r) => <p className="text-xs max-w-xs truncate">{r.symptoms || '—'}</p>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Clinical Actions',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {['Pending', 'Confirmed'].includes(r.status) && (
            <button onClick={() => runAction(r.id, 'check_in')} className="btn-secondary text-xs px-2.5 py-1">
              Check In
            </button>
          )}
          {['Confirmed', 'Checked-In'].includes(r.status) && (
            <button onClick={() => runAction(r.id, 'start_consultation')} className="btn-primary text-xs px-2.5 py-1">
              <Play className="h-3 w-3" /> Start
            </button>
          )}
          {r.status !== 'Cancelled' && (
            <button onClick={() => setSelectedAppt(r)} className="btn-secondary text-xs px-2.5 py-1">
              <FileEdit className="h-3 w-3" /> Consult / Rx
            </button>
          )}
          {r.status === 'In Consultation' && (
            <button onClick={() => runAction(r.id, 'complete')} className="btn-primary bg-emerald-600 text-xs px-2.5 py-1">
              <CheckCircle2 className="h-3 w-3" /> Done
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Calendar className="h-5 w-5 text-sky-600" />
          Doctor Appointments & History
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage assigned consultations, clinical notes, prescriptions, and lab requests.
        </p>
      </div>

      <div className="card p-4">
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search patient name, appointment ID, symptoms..."
        >
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="input-field w-auto"
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field w-auto">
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
        <DataTable data={filtered} columns={columns} keyExtractor={(r) => r.id} loading={loading} />
      </div>

      <ConsultationModal appointment={selectedAppt} onClose={() => setSelectedAppt(null)} onUpdated={load} />
    </div>
  );
};
