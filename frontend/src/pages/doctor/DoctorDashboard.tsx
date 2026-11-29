import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, FileEdit, Play, Users } from 'lucide-react';
import { appointmentService, doctorService } from '../../services/hospitalService';
import type { Appointment, Doctor } from '../../types';
import { StatCard } from '../../components/StatCard';
import { DashboardSkeleton } from '../../components/Skeleton';
import { EmptyState, ErrorState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { ConsultationModal } from '../../components/ConsultationModal';
import { useToast } from '../../contexts/ToastContext';
import { formatDate, getErrorMessage } from '../../utils/format';

export const DoctorDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<{
    doctor: Doctor;
    stats: {
      todays_appointments: number;
      completed_consultations: number;
      pending_consultations: number;
      average_waiting_time: number;
    };
    todays_appointments: Appointment[];
    upcoming_appointments: Appointment[];
  } | null>(null);
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const { showToast } = useToast();

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await doctorService.getMyDashboard();
      setData(res);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const runAction = async (apptId: number, action: 'check_in' | 'start_consultation' | 'complete') => {
    try {
      await appointmentService.workflow(apptId, action);
      showToast(`Appointment updated (${action.replace('_', ' ')})`, 'success');
      loadDashboard();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error || !data) return <ErrorState message={error || 'Unable to load dashboard'} onRetry={loadDashboard} />;

  const { doctor, stats, todays_appointments, upcoming_appointments } = data;

  return (
    <div className="space-y-6">
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-navy-900 to-navy-800 text-white border-0">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">
            {doctor.department_name} • Room {doctor.room_number}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold mt-1">{doctor.full_name}</h2>
          <p className="text-sm text-slate-300 mt-1">{doctor.specialization} • {doctor.qualification}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/doctor/queue"
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-semibold px-4 py-2.5 text-sm transition-colors"
          >
            <Clock className="h-4 w-4" />
            Manage Live Queue
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Today's Appointments" value={stats.todays_appointments} icon={Calendar} accent="navy" />
        <StatCard title="Pending Consultations" value={stats.pending_consultations} icon={Users} accent="amber" />
        <StatCard title="Completed Consultations" value={stats.completed_consultations} icon={CheckCircle2} accent="emerald" />
        <StatCard
          title="Avg. Wait Time"
          value={`${stats.average_waiting_time} min`}
          subtitle={`~${doctor.avg_consultation_minutes}m per patient`}
          icon={Clock}
          accent="sky"
        />
      </div>

      {/* Today's Schedule */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Today&apos;s Appointments</h3>
          <Link to="/doctor/appointments" className="text-xs font-medium text-sky-600 hover:underline">
            View all history →
          </Link>
        </div>

        {todays_appointments.length === 0 ? (
          <EmptyState title="No appointments scheduled today" description="Upcoming appointments are listed below." />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {todays_appointments.map((appt) => (
              <div key={appt.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">{appt.patient_name}</span>
                    <span className="text-xs font-mono text-slate-400">{appt.patient_code}</span>
                    <StatusBadge status={appt.status} />
                    {appt.queue_entry && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
                        Token {appt.queue_entry.token_display}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {appt.time_slot} • Symptoms: <span className="text-slate-700 dark:text-slate-300">{appt.symptoms}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {['Pending', 'Confirmed'].includes(appt.status) && (
                    <button onClick={() => runAction(appt.id, 'check_in')} className="btn-secondary text-xs py-1.5 px-3">
                      Check In
                    </button>
                  )}
                  {['Confirmed', 'Checked-In'].includes(appt.status) && (
                    <button onClick={() => runAction(appt.id, 'start_consultation')} className="btn-primary text-xs py-1.5 px-3">
                      <Play className="h-3.5 w-3.5" />
                      Start
                    </button>
                  )}
                  {appt.status !== 'Cancelled' && (
                    <button onClick={() => setSelectedAppt(appt)} className="btn-secondary text-xs py-1.5 px-3">
                      <FileEdit className="h-3.5 w-3.5" />
                      Notes / Rx / Lab
                    </button>
                  )}
                  {appt.status === 'In Consultation' && (
                    <button onClick={() => runAction(appt.id, 'complete')} className="btn-primary bg-emerald-600 hover:bg-emerald-700 text-xs py-1.5 px-3">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Complete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upcoming */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Upcoming Scheduled Visits</h3>
        </div>
        {upcoming_appointments.length === 0 ? (
          <EmptyState title="No upcoming visits" />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcoming_appointments.map((appt) => (
              <div key={appt.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{appt.patient_name}</p>
                  <p className="text-xs text-slate-500">
                    {formatDate(appt.appointment_date)} • {appt.time_slot} • {appt.symptoms}
                  </p>
                </div>
                <StatusBadge status={appt.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      <ConsultationModal
        appointment={selectedAppt}
        onClose={() => setSelectedAppt(null)}
        onUpdated={loadDashboard}
      />
    </div>
  );
};
