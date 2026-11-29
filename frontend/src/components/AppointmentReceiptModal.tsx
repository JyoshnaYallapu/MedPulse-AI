import React from 'react';
import { Download, Printer, CheckCircle2, Calendar, Clock, MapPin, Stethoscope, Hash } from 'lucide-react';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';
import type { Appointment } from '../types';
import { formatDate } from '../utils/format';

export const AppointmentReceiptModal: React.FC<{
  appointment: Appointment | null;
  onClose: () => void;
}> = ({ appointment, onClose }) => {
  if (!appointment) return null;

  const handleDownloadText = () => {
    const content = [
      '====================================================',
      '        MEDICARE SMART HOSPITAL - CONFIRMATION      ',
      '====================================================',
      `Appointment ID   : ${appointment.appointment_code}`,
      `Status           : ${appointment.status}`,
      `Patient          : ${appointment.patient_name || 'N/A'} (${appointment.patient_code || ''})`,
      `Department       : ${appointment.department_name || 'N/A'}`,
      `Doctor           : ${appointment.doctor_name || 'N/A'}`,
      `Room             : ${appointment.doctor_room || 'OPD'}`,
      `Date             : ${appointment.appointment_date}`,
      `Time Slot        : ${appointment.time_slot}`,
      `Visit Type       : ${appointment.visit_type}`,
      appointment.queue_entry
        ? `Queue Token      : ${appointment.queue_entry.token_display} (Est. Wait: ${appointment.queue_entry.estimated_wait_minutes} mins)`
        : 'Queue Token      : Assigned upon check-in',
      `Reason / Symptoms: ${appointment.symptoms || 'N/A'}`,
      '====================================================',
      'Please arrive 15 minutes before your scheduled slot.',
      'Toll-Free Helpline: 1800-MED-CARE',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${appointment.appointment_code}-confirmation.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      open={Boolean(appointment)}
      onClose={onClose}
      title="Appointment Confirmation"
      subtitle={`Reference ID: ${appointment.appointment_code}`}
      maxWidth="md"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {appointment.appointment_code}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {appointment.department_name}
              </p>
            </div>
          </div>
          <StatusBadge status={appointment.status} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Stethoscope className="h-3.5 w-3.5" /> Doctor
            </div>
            <p className="font-semibold text-slate-900 dark:text-white mt-1">{appointment.doctor_name}</p>
            <p className="text-xs text-slate-500">{appointment.doctor_specialization}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <MapPin className="h-3.5 w-3.5" /> Location
            </div>
            <p className="font-semibold text-slate-900 dark:text-white mt-1">
              Room {appointment.doctor_room || 'OPD'}
            </p>
            <p className="text-xs text-slate-500">{appointment.department_name}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Calendar className="h-3.5 w-3.5" /> Date
            </div>
            <p className="font-semibold text-slate-900 dark:text-white mt-1">
              {formatDate(appointment.appointment_date)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5" /> Time Slot
            </div>
            <p className="font-semibold text-slate-900 dark:text-white mt-1">{appointment.time_slot}</p>
          </div>
        </div>

        {appointment.queue_entry && (
          <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Hash className="h-5 w-5 text-sky-600" />
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Smart Queue Token</p>
                <p className="text-base font-bold text-navy-900 dark:text-sky-300">
                  {appointment.queue_entry.token_display}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">Estimated Wait</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {appointment.queue_entry.estimated_wait_minutes} mins
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={() => window.print()} className="btn-secondary">
            <Printer className="h-4 w-4" />
            Print
          </button>
          <button type="button" onClick={handleDownloadText} className="btn-primary">
            <Download className="h-4 w-4" />
            Download Confirmation
          </button>
        </div>
      </div>
    </Modal>
  );
};
