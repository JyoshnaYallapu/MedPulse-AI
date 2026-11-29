import React, { useEffect, useState } from 'react';
import { FileText, FlaskConical, Pill } from 'lucide-react';
import { clinicalService } from '../../services/hospitalService';
import type { LabTest, MedicalRecord, Prescription } from '../../types';
import { StatusBadge } from '../../components/StatusBadge';
import { EmptyState } from '../../components/EmptyState';
import { DashboardSkeleton } from '../../components/Skeleton';
import { formatDate, formatDateTime, getErrorMessage } from '../../utils/format';
import { useToast } from '../../contexts/ToastContext';

export const PatientMedicalRecordsPage: React.FC = () => {
  const [tab, setTab] = useState<'prescriptions' | 'records' | 'labs'>('prescriptions');
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [labs, setLabs] = useState<LabTest[]>([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      try {
        const [rx, rec, lt] = await Promise.all([
          clinicalService.listPrescriptions(),
          clinicalService.listMedicalRecords(),
          clinicalService.listLabTests(),
        ]);
        setPrescriptions(rx);
        setRecords(rec);
        setLabs(lt);
      } catch (err) {
        showToast(getErrorMessage(err), 'error');
      } finally {
        setLoading(false);
      }
    };
    loadAll();
  }, [showToast]);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Medical Records & Diagnostics</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Access your digital prescriptions, consultation history, and laboratory reports.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={() => setTab('prescriptions')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === 'prescriptions'
              ? 'bg-navy-900 text-white dark:bg-sky-600'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Pill className="h-4 w-4" />
          Prescriptions ({prescriptions.length})
        </button>
        <button
          onClick={() => setTab('records')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === 'records'
              ? 'bg-navy-900 text-white dark:bg-sky-600'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <FileText className="h-4 w-4" />
          Medical History ({records.length})
        </button>
        <button
          onClick={() => setTab('labs')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === 'labs'
              ? 'bg-navy-900 text-white dark:bg-sky-600'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
          }`}
        >
          <FlaskConical className="h-4 w-4" />
          Lab Reports ({labs.length})
        </button>
      </div>

      {/* Prescriptions Tab */}
      {tab === 'prescriptions' && (
        <div className="space-y-4">
          {prescriptions.length === 0 ? (
            <div className="card">
              <EmptyState title="No prescriptions yet" description="Prescriptions issued by your doctor will appear here." />
            </div>
          ) : (
            prescriptions.map((rx) => (
              <div key={rx.id} className="card p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <span className="text-xs font-mono text-sky-600 dark:text-sky-400 font-semibold">
                      {rx.prescription_code}
                    </span>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5">{rx.diagnosis}</h3>
                    <p className="text-xs text-slate-500">
                      Prescribed by {rx.doctor_name} ({rx.department_name}) • {formatDate(rx.created_at)}
                    </p>
                  </div>
                  {rx.follow_up_date && (
                    <span className="text-xs px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                      Follow-up: {formatDate(rx.follow_up_date)}
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="text-xs text-slate-500 border-b border-slate-100 dark:border-slate-800">
                        <th className="py-2 pr-4">Medication</th>
                        <th className="py-2 pr-4">Dosage</th>
                        <th className="py-2 pr-4">Frequency</th>
                        <th className="py-2 pr-4">Duration</th>
                        <th className="py-2">Instructions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {rx.items.map((item, idx) => (
                        <tr key={item.id || idx}>
                          <td className="py-2.5 pr-4 font-medium">{item.medication_name}</td>
                          <td className="py-2.5 pr-4">{item.dosage}</td>
                          <td className="py-2.5 pr-4">{item.frequency}</td>
                          <td className="py-2.5 pr-4">{item.duration}</td>
                          <td className="py-2.5 text-slate-500">{item.instructions || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {rx.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg">
                    <strong>Doctor Notes:</strong> {rx.notes}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Medical History Tab */}
      {tab === 'records' && (
        <div className="space-y-4">
          {records.length === 0 ? (
            <div className="card">
              <EmptyState title="No medical records" description="Your clinical summaries and vitals will appear here." />
            </div>
          ) : (
            records.map((rec) => (
              <div key={rec.id} className="card p-6 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono text-slate-400">{rec.record_code}</span>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{rec.title}</h3>
                    <p className="text-xs text-slate-500">
                      {rec.doctor_name || 'Hospital Clinician'} • {formatDateTime(rec.recorded_at)}
                    </p>
                  </div>
                  <StatusBadge status={rec.record_type} />
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{rec.summary}</p>
                {rec.vitals && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {Object.entries(rec.vitals).map(([k, v]) => (
                      <span
                        key={k}
                        className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      >
                        <strong className="uppercase">{k}:</strong> {v}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Lab Reports Tab */}
      {tab === 'labs' && (
        <div className="space-y-4">
          {labs.length === 0 ? (
            <div className="card">
              <EmptyState title="No lab tests" description="Laboratory orders and test results will appear here." />
            </div>
          ) : (
            labs.map((lt) => (
              <div key={lt.id} className="card p-6 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono text-slate-400">{lt.test_code} • {lt.category}</span>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{lt.test_name}</h3>
                    <p className="text-xs text-slate-500">
                      Ordered by {lt.doctor_name || 'Physician'} • {formatDateTime(lt.requested_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={lt.priority} />
                    <StatusBadge status={lt.status} />
                  </div>
                </div>
                {lt.result_value && (
                  <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-sm">
                    <p className="font-semibold text-emerald-900 dark:text-emerald-200">Result: {lt.result_value}</p>
                    {lt.reference_range && <p className="text-xs text-emerald-700 dark:text-emerald-400">Reference: {lt.reference_range}</p>}
                    {lt.result_summary && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{lt.result_summary}</p>}
                  </div>
                )}
                {lt.notes && <p className="text-xs text-slate-500">Notes: {lt.notes}</p>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
