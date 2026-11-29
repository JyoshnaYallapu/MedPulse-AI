import React, { useState } from 'react';
import { FlaskConical, Pill, Plus, Save, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { appointmentService, clinicalService } from '../services/hospitalService';
import type { Appointment, PrescriptionItem } from '../types';
import { useToast } from '../contexts/ToastContext';
import { getErrorMessage } from '../utils/format';

export const ConsultationModal: React.FC<{
  appointment: Appointment | null;
  onClose: () => void;
  onUpdated: () => void;
}> = ({ appointment, onClose, onUpdated }) => {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'notes' | 'prescription' | 'lab'>('notes');

  const [diagnosis, setDiagnosis] = useState(appointment?.diagnosis || appointment?.prescription?.diagnosis || '');
  const [notes, setNotes] = useState(appointment?.consultation_notes || '');
  const [savingNotes, setSavingNotes] = useState(false);

  const [rxNotes, setRxNotes] = useState(appointment?.prescription?.notes || '');
  const [followUpDate, setFollowUpDate] = useState(appointment?.prescription?.follow_up_date || '');
  const [items, setItems] = useState<PrescriptionItem[]>(
    appointment?.prescription?.items?.length
      ? appointment.prescription.items
      : [{ medication_name: '', dosage: '', frequency: '', duration: '', instructions: '' }]
  );
  const [savingRx, setSavingRx] = useState(false);

  const [labTestName, setLabTestName] = useState('');
  const [labCategory, setLabCategory] = useState('Pathology');
  const [labPriority, setLabPriority] = useState('Routine');
  const [labNotes, setLabNotes] = useState('');
  const [savingLab, setSavingLab] = useState(false);

  if (!appointment) return null;

  const handleSaveNotes = async (completeVisit: boolean) => {
    setSavingNotes(true);
    try {
      await appointmentService.workflow(appointment.id, completeVisit ? 'complete' : 'notes', {
        diagnosis,
        consultation_notes: notes,
      });
      showToast(completeVisit ? 'Consultation completed!' : 'Consultation notes saved.', 'success');
      onUpdated();
      if (completeVisit) onClose();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleSavePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diagnosis.trim()) {
      showToast('Please enter a diagnosis for the prescription.', 'error');
      return;
    }
    setSavingRx(true);
    try {
      await clinicalService.createPrescription({
        appointment_id: appointment.id,
        diagnosis: diagnosis.trim(),
        notes: rxNotes.trim() || undefined,
        follow_up_date: followUpDate || undefined,
        items: items.map((item) => ({
          medication_name: item.medication_name,
          dosage: item.dosage,
          frequency: item.frequency,
          duration: item.duration,
          instructions: item.instructions || undefined,
        })),
      });
      showToast('Prescription issued and patient notified!', 'success');
      onUpdated();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingRx(false);
    }
  };

  const handleRequestLab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!labTestName.trim()) return;
    setSavingLab(true);
    try {
      await clinicalService.requestLabTest({
        appointment_id: appointment.id,
        test_name: labTestName.trim(),
        category: labCategory,
        priority: labPriority,
        notes: labNotes.trim() || undefined,
      });
      showToast('Lab test requested!', 'success');
      setLabTestName('');
      setLabNotes('');
      onUpdated();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingLab(false);
    }
  };

  return (
    <Modal
      open={Boolean(appointment)}
      onClose={onClose}
      title={`Clinical Workspace — ${appointment.patient_name}`}
      subtitle={`${appointment.appointment_code} • ${appointment.time_slot} • Symptoms: ${appointment.symptoms || 'N/A'}`}
      maxWidth="2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
              tab === 'notes' ? 'bg-navy-900 text-white dark:bg-sky-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Consultation Notes
          </button>
          <button
            type="button"
            onClick={() => setTab('prescription')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
              tab === 'prescription' ? 'bg-navy-900 text-white dark:bg-sky-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Pill className="h-3.5 w-3.5" />
            Prescription
          </button>
          <button
            type="button"
            onClick={() => setTab('lab')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
              tab === 'lab' ? 'bg-navy-900 text-white dark:bg-sky-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Request Lab Test
          </button>
        </div>

        {tab === 'notes' && (
          <div className="space-y-4">
            <div>
              <label className="label-text">Clinical Diagnosis / Impression</label>
              <input
                type="text"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g., Mild Essential Hypertension"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Consultation Notes</label>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Examination findings, vitals, advice..."
                className="input-field"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={savingNotes}
                onClick={() => handleSaveNotes(false)}
                className="btn-secondary"
              >
                <Save className="h-4 w-4" />
                Save Draft Notes
              </button>
              {appointment.status !== 'Completed' && (
                <button
                  type="button"
                  disabled={savingNotes}
                  onClick={() => handleSaveNotes(true)}
                  className="btn-primary"
                >
                  Complete Consultation
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'prescription' && (
          <form onSubmit={handleSavePrescription} className="space-y-4">
            <div>
              <label className="label-text">Diagnosis *</label>
              <input
                type="text"
                required
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Primary diagnosis"
                className="input-field"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="label-text mb-0">Medications</label>
                <button
                  type="button"
                  onClick={() =>
                    setItems([...items, { medication_name: '', dosage: '', frequency: '', duration: '', instructions: '' }])
                  }
                  className="text-xs font-medium text-sky-600 hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Medication
                </button>
              </div>
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-2 items-center"
                >
                  <input
                    required
                    placeholder="Medication"
                    value={item.medication_name}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx].medication_name = e.target.value;
                      setItems(copy);
                    }}
                    className="input-field text-xs sm:col-span-2"
                  />
                  <input
                    required
                    placeholder="Dosage (500mg)"
                    value={item.dosage}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx].dosage = e.target.value;
                      setItems(copy);
                    }}
                    className="input-field text-xs"
                  />
                  <input
                    required
                    placeholder="Freq (BID)"
                    value={item.frequency}
                    onChange={(e) => {
                      const copy = [...items];
                      copy[idx].frequency = e.target.value;
                      setItems(copy);
                    }}
                    className="input-field text-xs"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      required
                      placeholder="Duration (5d)"
                      value={item.duration}
                      onChange={(e) => {
                        const copy = [...items];
                        copy[idx].duration = e.target.value;
                        setItems(copy);
                      }}
                      className="input-field text-xs"
                    />
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems(items.filter((_, i) => i !== idx))}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text">Follow-Up Date</label>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Patient Instructions</label>
                <input
                  type="text"
                  value={rxNotes}
                  onChange={(e) => setRxNotes(e.target.value)}
                  placeholder="Take after meals, stay hydrated..."
                  className="input-field"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={savingRx} className="btn-primary">
                {savingRx ? 'Saving Prescription...' : 'Save & Issue Prescription'}
              </button>
            </div>
          </form>
        )}

        {tab === 'lab' && (
          <form onSubmit={handleRequestLab} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="label-text">Lab Test Name *</label>
                <input
                  type="text"
                  required
                  value={labTestName}
                  onChange={(e) => setLabTestName(e.target.value)}
                  placeholder="e.g., Complete Blood Count (CBC), HbA1c, Troponin-I"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Priority</label>
                <select value={labPriority} onChange={(e) => setLabPriority(e.target.value)} className="input-field">
                  <option value="Routine">Routine</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text">Category</label>
                <select value={labCategory} onChange={(e) => setLabCategory(e.target.value)} className="input-field">
                  <option value="Pathology">Pathology</option>
                  <option value="Biochemistry">Biochemistry</option>
                  <option value="Hematology">Hematology</option>
                  <option value="Radiology">Radiology</option>
                  <option value="Cardiology">Cardiology Diagnostics</option>
                </select>
              </div>
              <div>
                <label className="label-text">Clinical Notes</label>
                <input
                  type="text"
                  value={labNotes}
                  onChange={(e) => setLabNotes(e.target.value)}
                  placeholder="Fasting required, etc."
                  className="input-field"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={savingLab} className="btn-primary">
                {savingLab ? 'Requesting...' : 'Order Lab Test'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
