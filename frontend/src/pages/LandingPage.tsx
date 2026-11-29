import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  Clock,
  ShieldCheck,
  Stethoscope,
  Users,
  Moon,
  Sun,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { AIAssistantWidget } from '../components/AIAssistantWidget';

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const portalPath = user ? `/${user.role}` : '/login';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-navy-900 dark:bg-sky-600 flex items-center justify-center text-white">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-navy-900 dark:text-white">MediCare</span>
              <span className="ml-1.5 text-xs font-medium text-sky-600 dark:text-sky-400">Cloud</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <Link to={portalPath} className="btn-primary">
                Go to {user.role} Portal
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary">
                  Patient Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Enterprise Clinical Operations & Smart Queue Platform
            </div>

            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-navy-950 dark:text-white leading-[1.12]">
              Modern Healthcare Operations,{' '}
              <span className="text-sky-600 dark:text-sky-400">Precision Engineered.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              MediCare Cloud unifies real-time appointment scheduling, smart outpatient queue management, digital
              prescriptions, lab diagnostics, and hospital-wide analytics in one secure role-based workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to={user ? portalPath : '/login'} className="btn-primary px-6 py-3 text-sm">
                Launch Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/register" className="btn-secondary px-6 py-3 text-sm">
                Create Patient Account
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="card p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Role-Based Portals
                </span>
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Live System</span>
              </div>

              <div className="space-y-3">
                <Link
                  to="/login?role=patient"
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 hover:bg-sky-50/40 dark:hover:bg-sky-950/20 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-sky-50 dark:bg-sky-950 flex items-center justify-center text-sky-600">
                      <CalendarCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Patient Portal</p>
                      <p className="text-xs text-slate-500">Book slots, live queue tracker, Rx & lab reports</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>

                <Link
                  to="/login?role=doctor"
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 hover:bg-sky-50/40 dark:hover:bg-sky-950/20 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center text-indigo-600">
                      <Stethoscope className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Doctor Clinical Console</p>
                      <p className="text-xs text-slate-500">Consultations, e-prescriptions, queue & schedule</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>

                <Link
                  to="/login?role=admin"
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500 hover:bg-sky-50/40 dark:hover:bg-sky-950/20 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-navy-50 dark:bg-navy-900 flex items-center justify-center text-navy-900 dark:text-sky-300">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Administrator Command Center</p>
                      <p className="text-xs text-slate-500">Analytics, staff, departments, queues & audit logs</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <Clock className="h-6 w-6 text-sky-600 mb-3" />
            <h3 className="text-base font-semibold">Conflict-Free Slot Engine</h3>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              Real-time availability generation backed by database uniqueness constraints to prevent double bookings.
            </p>
          </div>
          <div className="p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <Users className="h-6 w-6 text-indigo-600 mb-3" />
            <h3 className="text-base font-semibold">Live Smart Queue</h3>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              Automated token generation, wait-time estimation, check-in, call-next, and skip workflows synced across
              dashboards.
            </p>
          </div>
          <div className="p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <ShieldCheck className="h-6 w-6 text-emerald-600 mb-3" />
            <h3 className="text-base font-semibold">RBAC & Audit Security</h3>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              JWT authentication, bcrypt password hashing, strict role isolation, and immutable administrative audit trails.
            </p>
          </div>
        </div>
      </section>

      <AIAssistantWidget />
    </div>
  );
};
