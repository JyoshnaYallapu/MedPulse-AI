import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  Building2,
  Calendar,
  CalendarPlus,
  ClipboardList,
  Clock,
  FileText,
  LayoutDashboard,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import type { UserRole } from '../types';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const ROLE_NAV: Record<UserRole, NavItem[]> = {
  patient: [
    { label: 'Overview', to: '/patient', icon: LayoutDashboard, end: true },
    { label: 'Book Appointment', to: '/patient/book', icon: CalendarPlus },
    { label: 'My Appointments', to: '/patient/appointments', icon: Calendar },
    { label: 'Medical Records', to: '/patient/records', icon: FileText },
    { label: 'Doctors Directory', to: '/patient/doctors', icon: Stethoscope },
    { label: 'My Profile', to: '/patient/profile', icon: UserCircle },
  ],
  doctor: [
    { label: 'Overview', to: '/doctor', icon: LayoutDashboard, end: true },
    { label: 'Appointments', to: '/doctor/appointments', icon: Calendar },
    { label: 'Live Queue', to: '/doctor/queue', icon: Clock },
    { label: 'Availability', to: '/doctor/schedule', icon: ClipboardList },
    { label: 'My Patients', to: '/doctor/patients', icon: Users },
    { label: 'My Profile', to: '/doctor/profile', icon: UserCircle },
  ],
  admin: [
    { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Appointments', to: '/admin/appointments', icon: Calendar },
    { label: 'Live Queue', to: '/admin/queue', icon: Clock },
    { label: 'Patients', to: '/admin/patients', icon: Users },
    { label: 'Doctors', to: '/admin/doctors', icon: Stethoscope },
    { label: 'Departments', to: '/admin/departments', icon: Building2 },
    { label: 'Users & Roles', to: '/admin/users', icon: UserCheck },
    { label: 'Audit Logs', to: '/admin/audit-logs', icon: ShieldCheck },
  ],
};

export const Sidebar: React.FC<{
  role: UserRole;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}> = ({ role, mobileOpen, onCloseMobile }) => {
  const items = ROLE_NAV[role] || [];

  const content = (
    <div className="flex flex-col h-full bg-navy-950 text-slate-200 w-64 border-r border-navy-900">
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-sky-500 flex items-center justify-center text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-white">MediCare</span>
            <span className="block text-[10px] uppercase tracking-widest text-sky-300/80 font-semibold">
              {role} Portal
            </span>
          </div>
        </div>
        <button onClick={onCloseMobile} className="lg:hidden p-1 text-slate-400 hover:text-white">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-sky-600/20 text-sky-300 border border-sky-500/30'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10">
        <div className="rounded-xl bg-white/5 p-3 text-xs text-slate-300">
          <p className="font-semibold text-white">24/7 Emergency Desk</p>
          <p className="text-slate-400 mt-0.5">Toll-Free: 1800-MED-CARE</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={onCloseMobile} />
          <div className="relative z-10">{content}</div>
        </div>
      )}
    </>
  );
};
