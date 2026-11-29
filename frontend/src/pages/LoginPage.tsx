import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Activity, ArrowRight, KeyRound, Lock, Mail } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { getErrorMessage } from '../utils/format';

const DEMO_ACCOUNTS = [
  {
    role: 'patient',
    label: 'Patient Demo',
    email: 'patient@medicare.com',
    password: 'Demo@123',
    badge: 'Alex Morgan',
  },
  {
    role: 'doctor',
    label: 'Doctor Demo',
    email: 'arjun@hospital.com',
    password: 'Doctor@123',
    badge: 'Dr. Arjun Sharma',
  },
  {
    role: 'admin',
    label: 'Admin Demo',
    email: 'admin@medicare.com',
    password: 'Admin@123',
    badge: 'Dr. Elena Vance',
  },
];

export const LoginPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>(initialRole);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password, selectedRole || undefined);
      showToast(`Welcome back, ${user.full_name}`, 'success');
      navigate(`/${user.role}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demo: (typeof DEMO_ACCOUNTS)[number]) => {
    setError('');
    setEmail(demo.email);
    setPassword(demo.password);
    setSelectedRole(demo.role);
    setSubmitting(true);
    try {
      const user = await login(demo.email, demo.password, demo.role);
      showToast(`Signed in as ${user.full_name} (${demo.role})`, 'success');
      navigate(`/${user.role}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Demo login failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-slate-50 dark:bg-slate-950 px-4 py-12">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-navy-900 dark:bg-sky-600 flex items-center justify-center text-white">
              <Activity className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold text-navy-950 dark:text-white">MediCare Cloud</span>
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">Sign in to your portal</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Access Patient, Doctor, or Administrator dashboards
          </p>
        </div>

        <div className="card p-6 sm:p-7">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label-text">Portal Role (Optional)</label>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="input-field"
              >
                <option value="">Auto-detect from account</option>
                <option value="patient">Patient</option>
                <option value="doctor">Doctor</option>
                <option value="admin">Administrator</option>
              </select>
            </div>

            <div>
              <label className="label-text">Email Address</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@hospital.com"
                  className="input-field pl-9"
                />
              </div>
            </div>

            <div>
              <label className="label-text">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-field pl-9"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
            New patient?{' '}
            <Link to="/register" className="font-semibold text-sky-600 dark:text-sky-400 hover:underline">
              Create a patient account
            </Link>
          </p>
        </div>

        {/* Demo Credentials Box */}
        <div className="card p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <KeyRound className="h-3.5 w-3.5 text-sky-600" />
            Quick Demo Access (1-Click Sign In)
          </div>
          <div className="grid grid-cols-1 gap-2">
            {DEMO_ACCOUNTS.map((demo) => (
              <button
                key={demo.role}
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin(demo)}
                className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 hover:bg-sky-50/50 dark:hover:bg-sky-950/30 transition-all text-left"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {demo.label} — {demo.badge}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {demo.email} / {demo.password}
                  </p>
                </div>
                <span className="text-xs font-medium text-sky-600 dark:text-sky-400">Enter →</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
