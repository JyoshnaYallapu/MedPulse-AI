import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { doctorService } from '../../services/hospitalService';
import type { Patient } from '../../types';
import { DataTable, type Column } from '../../components/DataTable';
import { SearchFilterBar } from '../../components/SearchFilterBar';
import { useToast } from '../../contexts/ToastContext';
import { formatDate, getErrorMessage } from '../../utils/format';

export const DoctorPatientsPage: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const { showToast } = useToast();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await doctorService.getMyPatients();
        setPatients(res);
      } catch (err) {
        showToast(getErrorMessage(err), 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [showToast]);

  const filtered = patients.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return p.full_name.toLowerCase().includes(q) || p.patient_code.toLowerCase().includes(q);
  });

  const columns: Column<Patient>[] = [
    { key: 'code', header: 'Patient ID', render: (r) => <span className="font-mono text-xs">{r.patient_code}</span> },
    {
      key: 'name',
      header: 'Patient Name',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-white">{r.full_name}</p>
          <p className="text-xs text-slate-500">{r.gender || '—'} • DOB: {formatDate(r.date_of_birth)}</p>
        </div>
      ),
    },
    { key: 'blood', header: 'Blood Group', render: (r) => r.blood_group || '—' },
    { key: 'allergies', header: 'Allergies', render: (r) => r.allergies || 'None reported' },
    { key: 'conditions', header: 'Conditions', render: (r) => r.chronic_conditions || 'None reported' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Users className="h-5 w-5 text-sky-600" />
          Assigned Patients
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Authorized clinical overview for patients with appointments assigned to you.
        </p>
      </div>

      <div className="card p-4">
        <SearchFilterBar searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search assigned patients..." />
      </div>

      <div className="card overflow-hidden">
        <DataTable data={filtered} columns={columns} keyExtractor={(r) => r.id} loading={loading} />
      </div>
    </div>
  );
};
