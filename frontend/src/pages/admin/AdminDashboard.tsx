import React, { useEffect, useState } from 'react';
import {
  Activity,
  Calendar,
  CheckCircle2,
  Clock,
  Stethoscope,
  Users,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminService } from '../../services/hospitalService';
import { StatCard } from '../../components/StatCard';
import { DashboardSkeleton } from '../../components/Skeleton';
import { ErrorState } from '../../components/EmptyState';
import { getErrorMessage } from '../../utils/format';

export const AdminDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<Awaited<ReturnType<typeof adminService.getAnalytics>> | null>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getAnalytics();
      setData(res);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <DashboardSkeleton />;
  if (error || !data) return <ErrorState message={error || 'Unable to load analytics'} onRetry={load} />;

  const { summary, appointment_trends, department_distribution } = data;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Hospital Operations Command Center</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Real-time metrics aggregated directly from the hospital relational database.
        </p>
      </div>

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Patients" value={summary.total_patients} icon={Users} accent="navy" />
        <StatCard
          title="Total Doctors"
          value={summary.total_doctors}
          subtitle={`${summary.active_doctors} active across ${summary.total_departments} depts`}
          icon={Stethoscope}
          accent="sky"
        />
        <StatCard
          title="Today's Appointments"
          value={summary.todays_appointments}
          subtitle={`${summary.total_appointments} total lifetime`}
          icon={Calendar}
          accent="indigo"
        />
        <StatCard
          title="Avg. Queue Wait"
          value={`${summary.avg_waiting_time} min`}
          subtitle="Live OPD waiting average"
          icon={Clock}
          accent="amber"
        />
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Completed Appointments" value={summary.completed_appointments} icon={CheckCircle2} accent="emerald" />
        <StatCard title="Active / Pending Visits" value={summary.pending_appointments} icon={AlertCircle} accent="sky" />
        <StatCard title="Cancelled Appointments" value={summary.cancelled_appointments} icon={XCircle} accent="rose" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Appointment Volume Trends</h3>
              <p className="text-xs text-slate-500">13-day window around today</p>
            </div>
            <Activity className="h-4 w-4 text-sky-600" />
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={appointment_trends}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Area type="monotone" dataKey="total" name="Total" stroke="#0284c7" fillOpacity={1} fill="url(#colorTotal)" strokeWidth={2} />
                <Area type="monotone" dataKey="completed" name="Completed" stroke="#10b981" fillOpacity={0} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Department-Wise Distribution
              </h3>
              <p className="text-xs text-slate-500">Total appointments per clinical department</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={department_distribution} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis dataKey="department" type="category" width={110} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="appointments" name="Appointments" fill="#0f1f3d" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
