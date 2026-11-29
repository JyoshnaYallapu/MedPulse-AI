import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CalendarPlus, Clock, FileText, FlaskConical, Hash, Bell, CheckCircle2 } from 'lucide-react';
import { patientService, queueService } from '../../services/hospitalService';
import type { AppNotification, Appointment, Patient, QueueEntry } from '../../types';
import { StatCard } from '../../components/StatCard';
import { DashboardSkeleton } from '../../components/Skeleton';
import { ErrorState, EmptyState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate, formatDateTime, getErrorMessage } from '../../utils/format';
import { useToast } from '../../contexts/ToastContext';

export const PatientDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<{
    patient: Patient;
    stats: {
      total_appointments: number;
      upcoming_count: number;
      completed_appointments: number;
      prescriptions_count: number;
      lab_tests_count: number;
    };
    next_appointment: Appointment | null;
    active_queue: QueueEntry | null;
    recent_activity: Appointment[];
    notifications: AppNotification[];
  } | null>(null);
  const { showToast } = useToast();

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await patientService.getMyDashboard();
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

  const handleCheckIn = async (appointmentId: number) => {
    try {
      const entry = await queueService.checkIn(appointmentId);
      showToast(`Checked in! Your queue token is ${entry.token_display}`, 'success');
      loadDashboard();
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to check in'), 'error');
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error || !data) return <ErrorState message={error || 'Unable to load dashboard'} onRetry={loadDashboard} />;

  const { patient, stats, next_appointment, active_queue, recent_activity, notifications } = data;
  const todayIso = new Date().toISOString().split('T')[0];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-navy-900 to-navy-800 text-white border-0">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">
            Patient ID: {patient.patient_code}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold mt-1">Welcome back, {patient.full_name}</h2>
          <p className="text-sm text-slate-300 mt-1">
            Manage your upcoming visits, live queue position, prescriptions, and lab diagnostics.
          </p>
        </div>
        <Link
          to="/patient/book"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-semibold px-5 py-2.5 text-sm transition-colors shrink-0"
        >
          <CalendarPlus className="h-4 w-4" />
          Book Appointment
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Appointments"
          value={stats.total_appointments}
          subtitle={`${stats.completed_appointments} completed`}
          icon={Calendar}
          accent="navy"
        />
        <StatCard
          title="Live Queue Position"
          value={
            active_queue
              ? active_queue.status === 'In consultation'
                ? 'In Room'
                : `#${active_queue.position_in_queue ?? active_queue.queue_number}`
              : '—'
          }
          subtitle={active_queue ? `Token ${active_queue.token_display} (${active_queue.status})` : 'No active queue today'}
          icon={Hash}
          accent="sky"
        />
        <StatCard
          title="Est. Wait Time"
          value={active_queue ? `${active_queue.estimated_wait_minutes} min` : '—'}
          subtitle={active_queue ? `${active_queue.patients_ahead ?? 0} patients ahead` : 'Check in on visit day'}
          icon={Clock}
          accent="indigo"
        />
        <StatCard
          title="Prescriptions & Labs"
          value={stats.prescriptions_count + stats.lab_tests_count}
          subtitle={`${stats.prescriptions_count} Rx • ${stats.lab_tests_count} Lab tests`}
          icon={FileText}
          accent="emerald"
        />
      </div>

      {/* Upcoming Appointment & Live Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Next Upcoming Appointment</h3>
            <Link to="/patient/appointments" className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline">
              View all →
            </Link>
          </div>

          {next_appointment ? (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-mono text-slate-500">{next_appointment.appointment_code}</span>
                  <h4 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                    {next_appointment.doctor_name}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {next_appointment.department_name} • Room {next_appointment.doctor_room || 'OPD'}
                  </p>
                </div>
                <StatusBadge status={next_appointment.status} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block">Date</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {formatDate(next_appointment.appointment_date)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Time Slot</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{next_appointment.time_slot}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Queue Token</span>
                  <span className="font-semibold text-sky-600 dark:text-sky-400">
                    {next_appointment.queue_entry?.token_display || 'Pending check-in'}
                  </span>
                </div>
              </div>

              {next_appointment.appointment_date === todayIso &&
                ['Pending', 'Confirmed'].includes(next_appointment.status) && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-end">
                    <button onClick={() => handleCheckIn(next_appointment.id)} className="btn-primary text-xs">
                      <CheckCircle2 className="h-4 w-4" />
                      Check In Now
                    </button>
                  </div>
                )}
            </div>
          ) : (
            <EmptyState
              title="No upcoming appointments"
              description="Schedule a visit with one of our specialists to get started."
              action={
                <Link to="/patient/book" className="btn-primary text-xs">
                  Book Appointment
                </Link>
              }
            />
          )}
        </div>

        {/* Notifications Panel */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="h-4 w-4 text-sky-600" />
              Recent Notifications
            </h3>
          </div>
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No recent notifications.</p>
          ) : (
            <div className="space-y-3">
              {notifications.slice(0, 4).map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">{n.message}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(n.created_at)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Recent Appointment Activity</h3>
          <Link to="/patient/records" className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:underline">
            <FlaskConical className="h-3.5 w-3.5" />
            View Medical Records
          </Link>
        </div>
        {recent_activity.length === 0 ? (
          <EmptyState title="No recent activity" description="Your appointment history will appear here." />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recent_activity.map((appt) => (
              <div key={appt.id} className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {appt.doctor_name} <span className="text-slate-400 font-normal">({appt.department_name})</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDate(appt.appointment_date)} • {appt.time_slot} • {appt.appointment_code}
                  </p>
                </div>
                <StatusBadge status={appt.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
