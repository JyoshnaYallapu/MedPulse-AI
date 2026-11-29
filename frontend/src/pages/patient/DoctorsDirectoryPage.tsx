import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, Clock, MapPin, Stethoscope } from 'lucide-react';
import { departmentService, doctorService } from '../../services/hospitalService';
import type { Department, Doctor } from '../../types';
import { SearchFilterBar } from '../../components/SearchFilterBar';
import { StatusBadge } from '../../components/StatusBadge';
import { EmptyState } from '../../components/EmptyState';
import { DashboardSkeleton } from '../../components/Skeleton';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../utils/format';

export const DoctorsDirectoryPage: React.FC = () => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState('');
  const [deptId, setDeptId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [docs, depts] = await Promise.all([doctorService.list(), departmentService.list()]);
        setDoctors(docs);
        setDepartments(depts);
      } catch (err) {
        showToast(getErrorMessage(err), 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [showToast]);

  const filtered = doctors.filter((doc) => {
    if (deptId && doc.department_id !== Number(deptId)) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      doc.full_name.toLowerCase().includes(q) ||
      doc.specialization.toLowerCase().includes(q) ||
      doc.department_name.toLowerCase().includes(q)
    );
  });

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Hospital Specialists Directory</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Explore board-certified doctors across all hospital departments.
        </p>
      </div>

      <div className="card p-4">
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by doctor name, specialization, or department..."
        >
          <select value={deptId} onChange={(e) => setDeptId(e.target.value)} className="input-field w-auto min-w-[180px]">
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </SearchFilterBar>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState title="No matching doctors" description="Try another search query or department filter." />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((doc) => (
            <div key={doc.id} className="card p-5 flex flex-col justify-between gap-4 hover:shadow-card transition-shadow">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-xl bg-navy-900 dark:bg-sky-600 text-white flex items-center justify-center shrink-0">
                      <Stethoscope className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{doc.full_name}</h3>
                      <p className="text-xs font-medium text-sky-600 dark:text-sky-400">{doc.department_name}</p>
                    </div>
                  </div>
                  <StatusBadge status={doc.is_available_today ? 'Active' : 'Inactive'} />
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300">{doc.specialization}</p>
                <p className="text-xs text-slate-500">{doc.qualification}</p>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    <span>{doc.experience_years} years experience • ~{doc.avg_consultation_minutes}m consult</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span>Room {doc.room_number || 'OPD'} • Fee ₹{doc.consultation_fee}</span>
                  </div>
                </div>
              </div>

              <Link to={`/patient/book?doctorId=${doc.id}`} className="btn-primary w-full text-xs py-2">
                <CalendarPlus className="h-3.5 w-3.5" />
                Book Appointment
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
