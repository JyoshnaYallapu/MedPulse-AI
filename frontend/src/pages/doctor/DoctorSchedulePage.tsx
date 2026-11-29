import React, { useEffect, useState } from 'react';
import { ClipboardList, Save } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { doctorService } from '../../services/hospitalService';
import type { DoctorAvailability } from '../../types';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../utils/format';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const DoctorSchedulePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const doctor = user?.doctor;
  const { showToast } = useToast();

  const [windows, setWindows] = useState<DoctorAvailability[]>([]);
  const [availableToday, setAvailableToday] = useState(doctor?.is_available_today ?? true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!doctor) return;
      const list = await doctorService.list();
      const me = list.find((d) => d.id === doctor.id);
      const existing = me?.availabilities || [];
      setAvailableToday(me?.is_available_today ?? true);

      const fullWeek = DAYS.map((_, idx) => {
        const match = existing.find((a) => a.day_of_week === idx);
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
      setWindows(fullWeek);
    };
    load();
  }, [doctor]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctor) return;
    setSaving(true);
    try {
      const activeWindows = windows.filter((w) => w.is_active);
      await doctorService.updateAvailability(doctor.id, activeWindows);
      await doctorService.update(doctor.id, { is_available_today: availableToday });
      await refreshUser();
      showToast('Working schedule & availability updated.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-sky-600" />
          Availability & Consultation Slots
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Configure your weekly working days and consultation slot durations.
        </p>
      </div>

      <form onSubmit={handleSave} className="card p-6 space-y-5">
        <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Available Today</p>
            <p className="text-xs text-slate-500">Toggle off if you are on leave or in surgery today.</p>
          </div>
          <input
            type="checkbox"
            checked={availableToday}
            onChange={(e) => setAvailableToday(e.target.checked)}
            className="h-5 w-5 accent-sky-600 rounded"
          />
        </div>

        <div className="space-y-3">
          {windows.map((win, idx) => (
            <div
              key={win.day_of_week}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3 items-center"
            >
              <label className="flex items-center gap-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={win.is_active}
                  onChange={(e) => {
                    const copy = [...windows];
                    copy[idx].is_active = e.target.checked;
                    setWindows(copy);
                  }}
                  className="h-4 w-4 accent-sky-600 rounded"
                />
                {DAYS[win.day_of_week]}
              </label>

              <div>
                <span className="text-[10px] uppercase text-slate-400 block">Start</span>
                <input
                  type="time"
                  disabled={!win.is_active}
                  value={win.start_time}
                  onChange={(e) => {
                    const copy = [...windows];
                    copy[idx].start_time = e.target.value;
                    setWindows(copy);
                  }}
                  className="input-field text-xs"
                />
              </div>

              <div>
                <span className="text-[10px] uppercase text-slate-400 block">End</span>
                <input
                  type="time"
                  disabled={!win.is_active}
                  value={win.end_time}
                  onChange={(e) => {
                    const copy = [...windows];
                    copy[idx].end_time = e.target.value;
                    setWindows(copy);
                  }}
                  className="input-field text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <span className="text-[10px] uppercase text-slate-400 block">Slot Duration</span>
                <select
                  disabled={!win.is_active}
                  value={win.slot_duration_minutes}
                  onChange={(e) => {
                    const copy = [...windows];
                    copy[idx].slot_duration_minutes = Number(e.target.value);
                    setWindows(copy);
                  }}
                  className="input-field text-xs"
                >
                  <option value={15}>15 minutes</option>
                  <option value={20}>20 minutes</option>
                  <option value={30}>30 minutes</option>
                  <option value={45}>45 minutes</option>
                  <option value={60}>60 minutes</option>
                </select>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving Schedule...' : 'Save Schedule'}
          </button>
        </div>
      </form>
    </div>
  );
};
