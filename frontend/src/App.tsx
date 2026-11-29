import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import type { UserRole } from './types';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

import { PatientDashboard } from './pages/patient/PatientDashboard';
import { BookAppointmentPage } from './pages/patient/BookAppointmentPage';
import { PatientAppointmentsPage } from './pages/patient/PatientAppointmentsPage';
import { PatientMedicalRecordsPage } from './pages/patient/PatientMedicalRecordsPage';
import { DoctorsDirectoryPage } from './pages/patient/DoctorsDirectoryPage';
import { PatientProfilePage } from './pages/patient/PatientProfilePage';

import { DoctorDashboard } from './pages/doctor/DoctorDashboard';
import { DoctorAppointmentsPage } from './pages/doctor/DoctorAppointmentsPage';
import { DoctorQueuePage } from './pages/doctor/DoctorQueuePage';
import { DoctorSchedulePage } from './pages/doctor/DoctorSchedulePage';
import { DoctorPatientsPage } from './pages/doctor/DoctorPatientsPage';
import { DoctorProfilePage } from './pages/doctor/DoctorProfilePage';

import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminAppointmentsPage } from './pages/admin/AdminAppointmentsPage';
import { AdminQueuePage } from './pages/admin/AdminQueuePage';
import { AdminPatientsPage } from './pages/admin/AdminPatientsPage';
import { AdminDoctorsPage } from './pages/admin/AdminDoctorsPage';
import { AdminDepartmentsPage } from './pages/admin/AdminDepartmentsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';

const ProtectedRoute: React.FC<{ allowedRoles: UserRole[]; children: React.ReactNode }> = ({
  allowedRoles,
  children,
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={`/${user.role}`} replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Patient Portal */}
              <Route
                path="/patient"
                element={
                  <ProtectedRoute allowedRoles={['patient']}>
                    <DashboardLayout title="Patient Portal" />
                  </ProtectedRoute>
                }
              >
                <Route index element={<PatientDashboard />} />
                <Route path="book" element={<BookAppointmentPage />} />
                <Route path="appointments" element={<PatientAppointmentsPage />} />
                <Route path="records" element={<PatientMedicalRecordsPage />} />
                <Route path="doctors" element={<DoctorsDirectoryPage />} />
                <Route path="profile" element={<PatientProfilePage />} />
              </Route>

              {/* Doctor Portal */}
              <Route
                path="/doctor"
                element={
                  <ProtectedRoute allowedRoles={['doctor']}>
                    <DashboardLayout title="Doctor Clinical Console" />
                  </ProtectedRoute>
                }
              >
                <Route index element={<DoctorDashboard />} />
                <Route path="appointments" element={<DoctorAppointmentsPage />} />
                <Route path="queue" element={<DoctorQueuePage />} />
                <Route path="schedule" element={<DoctorSchedulePage />} />
                <Route path="patients" element={<DoctorPatientsPage />} />
                <Route path="profile" element={<DoctorProfilePage />} />
              </Route>

              {/* Admin Portal */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <DashboardLayout title="Hospital Administration" />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboard />} />
                <Route path="appointments" element={<AdminAppointmentsPage />} />
                <Route path="queue" element={<AdminQueuePage />} />
                <Route path="patients" element={<AdminPatientsPage />} />
                <Route path="doctors" element={<AdminDoctorsPage />} />
                <Route path="departments" element={<AdminDepartmentsPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="audit-logs" element={<AdminAuditLogsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
};

export default App;
