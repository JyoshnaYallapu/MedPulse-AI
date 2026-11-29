import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Clock, Play, SkipForward } from 'lucide-react';
import { queueService } from '../../services/hospitalService';
import { useAuth } from '../../contexts/AuthContext';
import type { QueueEntry } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { EmptyState } from '../../components/EmptyState';
import { DashboardSkeleton } from '../../components/Skeleton';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../utils/format';

export const DoctorQueuePage: React.FC = () => {
  const { user } = useAuth();
  const [entries, setEntries] = useState<QueueEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const { showToast } = useToast();
  const todayIso = new Date().toISOString().split('T')[0];

  const loadQueue = async () => {
    setLoading(true);
    try {
      const list = await queueService.list({ date: todayIso });
      setEntries(list);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const handleCallNext = async () => {
    if (!user?.doctor?.id) return;
    setBusy(true);
    try {
      const entry = await queueService.callNext(user.doctor.id, todayIso);
      showToast(`Called ${entry.token_display} (${entry.patient_name})`, 'success');
      loadQueue();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (entryId: number, status: string) => {
    setBusy(true);
    try {
      await queueService.updateStatus(entryId, status);
      showToast(`Token updated to ${status}`, 'success');
      loadQueue();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <DashboardSkeleton />;

  const activeConsult = entries.find((e) => e.status === 'In consultation');
  const calledEntry = entries.find((e) => e.status === 'Called');
  const waitingCount = entries.filter((e) => e.status === 'Waiting').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="h-5 w-5 text-sky-600" />
            Live Outpatient Queue
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Date: {todayIso} • {waitingCount} waiting
          </p>
        </div>
        <button onClick={handleCallNext} disabled={busy || waitingCount === 0} className="btn-primary">
          <BellRing className="h-4 w-4" />
          Call Next Patient
        </button>
      </div>

      {/* Active Banner */}
      {(activeConsult || calledEntry) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeConsult && (
            <div className="card p-5 border-l-4 border-l-violet-600 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase text-violet-600">Currently In Consultation</p>
                <p className="text-lg font-bold mt-0.5">
                  {activeConsult.token_display} — {activeConsult.patient_name}
                </p>
                <p className="text-xs text-slate-500">{activeConsult.time_slot}</p>
              </div>
              <button
                onClick={() => handleStatusChange(activeConsult.id, 'Completed')}
                className="btn-primary bg-emerald-600 hover:bg-emerald-700 text-xs"
              >
                <CheckCircle2 className="h-4 w-4" />
                Complete
              </button>
            </div>
          )}
          {calledEntry && (
            <div className="card p-5 border-l-4 border-l-sky-600 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase text-sky-600">Called to Room</p>
                <p className="text-lg font-bold mt-0.5">
                  {calledEntry.token_display} — {calledEntry.patient_name}
                </p>
                <p className="text-xs text-slate-500">{calledEntry.time_slot}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleStatusChange(calledEntry.id, 'In consultation')}
                  className="btn-primary text-xs"
                >
                  <Play className="h-3.5 w-3.5" />
                  Start
                </button>
                <button
                  onClick={() => handleStatusChange(calledEntry.id, 'Skipped')}
                  className="btn-secondary text-xs"
                >
                  Skip
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Queue List */}
      <div className="card overflow-hidden">
        {entries.length === 0 ? (
          <EmptyState title="Queue is empty for today" description="Patients appear here once checked in or booked for today." />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {entries.map((entry) => (
              <div key={entry.id} className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="h-11 w-16 rounded-xl bg-navy-900 dark:bg-sky-900/60 text-white font-mono text-sm font-bold flex items-center justify-center">
                    {entry.token_display}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900 dark:text-white">{entry.patient_name}</p>
                      <StatusBadge status={entry.status} />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Slot: {entry.time_slot} • Est. Wait: {entry.estimated_wait_minutes} mins
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {entry.status === 'Waiting' && (
                    <>
                      <button
                        onClick={() => handleStatusChange(entry.id, 'Called')}
                        className="btn-secondary text-xs px-3 py-1.5"
                      >
                        Call
                      </button>
                      <button
                        onClick={() => handleStatusChange(entry.id, 'In consultation')}
                        className="btn-primary text-xs px-3 py-1.5"
                      >
                        <Play className="h-3.5 w-3.5" /> Start
                      </button>
                      <button
                        onClick={() => handleStatusChange(entry.id, 'Skipped')}
                        className="btn-secondary text-xs px-3 py-1.5"
                      >
                        <SkipForward className="h-3.5 w-3.5" /> Skip
                      </button>
                    </>
                  )}
                  {entry.status === 'Called' && (
                    <button
                      onClick={() => handleStatusChange(entry.id, 'In consultation')}
                      className="btn-primary text-xs px-3 py-1.5"
                    >
                      Start Consultation
                    </button>
                  )}
                  {entry.status === 'In consultation' && (
                    <button
                      onClick={() => handleStatusChange(entry.id, 'Completed')}
                      className="btn-primary bg-emerald-600 text-xs px-3 py-1.5"
                    >
                      Mark Completed
                    </button>
                  )}
                  {entry.status === 'Skipped' && (
                    <button
                      onClick={() => handleStatusChange(entry.id, 'Waiting')}
                      className="btn-secondary text-xs px-3 py-1.5"
                    >
                      Re-queue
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
