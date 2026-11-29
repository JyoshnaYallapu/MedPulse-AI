import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Clock, SkipForward } from 'lucide-react';
import { doctorService, queueService } from '../../services/hospitalService';
import type { Doctor, QueueEntry } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { EmptyState } from '../../components/EmptyState';
import { DashboardSkeleton } from '../../components/Skeleton';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../utils/format';

export const AdminQueuePage: React.FC = () => {
  const [entries, setEntries] = useState<QueueEntry[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();
  const todayIso = new Date().toISOString().split('T')[0];

  const load = async () => {
    setLoading(true);
    try {
      const [q, docs] = await Promise.all([
        queueService.list({ date: todayIso, doctor_id: selectedDoctor ? Number(selectedDoctor) : undefined }),
        doctorService.list(),
      ]);
      setEntries(q);
      setDoctors(docs);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedDoctor]);

  const handleCallNext = async () => {
    if (!selectedDoctor) {
      showToast('Select a specific doctor to call the next patient.', 'info');
      return;
    }
    try {
      const entry = await queueService.callNext(Number(selectedDoctor), todayIso);
      showToast(`Called ${entry.token_display} (${entry.patient_name})`, 'success');
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleStatus = async (id: number, status: string) => {
    try {
      await queueService.updateStatus(id, status);
      showToast(`Queue updated to ${status}`, 'success');
      load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="h-5 w-5 text-sky-600" />
            Live Hospital Queue Monitor
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time queue tokens, wait times, and patient flow across all doctors today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedDoctor}
            onChange={(e) => setSelectedDoctor(e.target.value)}
            className="input-field w-auto min-w-[200px]"
          >
            <option value="">All Doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.full_name} ({d.department_name})
              </option>
            ))}
          </select>
          <button onClick={handleCallNext} disabled={!selectedDoctor} className="btn-primary">
            <BellRing className="h-4 w-4" />
            Call Next Patient
          </button>
        </div>
      </div>

      <div className="card overflow-hidden">
        {entries.length === 0 ? (
          <EmptyState title="No queue entries found" description="Checked-in and same-day appointments appear here." />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {entries.map((entry) => (
              <div key={entry.id} className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="h-11 w-16 rounded-xl bg-navy-900 text-white font-mono text-sm font-bold flex items-center justify-center">
                    {entry.token_display}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900 dark:text-white">{entry.patient_name}</p>
                      <StatusBadge status={entry.status} />
                    </div>
                    <p className="text-xs text-slate-500">
                      {entry.doctor_name} ({entry.department_name}) • Pos: #{entry.position_in_queue ?? '—'} • Est. Wait:{' '}
                      {entry.estimated_wait_minutes} min
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {entry.status === 'Waiting' && (
                    <>
                      <button onClick={() => handleStatus(entry.id, 'Called')} className="btn-secondary text-xs px-3 py-1.5">
                        Call
                      </button>
                      <button onClick={() => handleStatus(entry.id, 'Skipped')} className="btn-secondary text-xs px-3 py-1.5">
                        <SkipForward className="h-3.5 w-3.5" /> Skip
                      </button>
                    </>
                  )}
                  {['Waiting', 'Called', 'In consultation'].includes(entry.status) && (
                    <button
                      onClick={() => handleStatus(entry.id, 'Completed')}
                      className="btn-primary bg-emerald-600 hover:bg-emerald-700 text-xs px-3 py-1.5"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
