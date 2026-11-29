import api from './api';
import type {
  ApiResponse,
  AppNotification,
  Appointment,
  AuditLog,
  Department,
  Doctor,
  DoctorAvailability,
  LabTest,
  MedicalRecord,
  Patient,
  Prescription,
  QueueEntry,
  TimeSlot,
  User,
} from '../types';

export const authService = {
  async login(email: string, password: string, role?: string) {
    const res = await api.post<ApiResponse<{ access_token: string; user: User }>>('/auth/login', {
      email,
      password,
      role,
    });
    return res.data.data;
  },
  async register(payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    date_of_birth?: string;
    gender?: string;
    blood_group?: string;
  }) {
    const res = await api.post<ApiResponse<{ access_token: string; user: User }>>('/auth/register', payload);
    return res.data.data;
  },
  async me() {
    const res = await api.get<ApiResponse<User>>('/auth/me');
    return res.data.data;
  },
  async logout() {
    await api.post('/auth/logout');
  },
};

export const departmentService = {
  async list(includeInactive = false) {
    const res = await api.get<ApiResponse<Department[]>>('/departments', {
      params: { include_inactive: includeInactive },
    });
    return res.data.data;
  },
  async create(payload: Partial<Department>) {
    const res = await api.post<ApiResponse<Department>>('/departments', payload);
    return res.data.data;
  },
  async update(id: number, payload: Partial<Department>) {
    const res = await api.put<ApiResponse<Department>>(`/departments/${id}`, payload);
    return res.data.data;
  },
};

export const doctorService = {
  async list(params?: { search?: string; department_id?: number; include_inactive?: boolean }) {
    const res = await api.get<ApiResponse<Doctor[]>>('/doctors', { params });
    return res.data.data;
  },
  async getSlots(doctorId: number, date: string) {
    const res = await api.get<ApiResponse<{ date: string; doctor_id: number; slots: TimeSlot[]; message?: string }>>(
      `/doctors/${doctorId}/slots`,
      { params: { date } }
    );
    return res.data.data;
  },
  async create(payload: Record<string, unknown>) {
    const res = await api.post<ApiResponse<Doctor>>('/doctors', payload);
    return res.data.data;
  },
  async update(doctorId: number, payload: Record<string, unknown>) {
    const res = await api.put<ApiResponse<Doctor>>(`/doctors/${doctorId}`, payload);
    return res.data.data;
  },
  async updateAvailability(doctorId: number, availabilities: DoctorAvailability[]) {
    const res = await api.put<ApiResponse<Doctor>>(`/doctors/${doctorId}/availability`, { availabilities });
    return res.data.data;
  },
  async getMyDashboard() {
    const res = await api.get<
      ApiResponse<{
        doctor: Doctor;
        stats: {
          todays_appointments: number;
          completed_consultations: number;
          pending_consultations: number;
          average_waiting_time: number;
        };
        todays_appointments: Appointment[];
        upcoming_appointments: Appointment[];
      }>
    >('/doctors/me/dashboard');
    return res.data.data;
  },
  async getMyPatients() {
    const res = await api.get<ApiResponse<Patient[]>>('/doctors/me/patients');
    return res.data.data;
  },
};

export const patientService = {
  async list(params?: { search?: string; page?: number; per_page?: number; paginate?: boolean }) {
    const res = await api.get<ApiResponse<Patient[]>>('/patients', { params });
    return res.data;
  },
  async create(payload: Record<string, unknown>) {
    const res = await api.post<ApiResponse<Patient>>('/patients', payload);
    return res.data.data;
  },
  async update(id: number, payload: Record<string, unknown>) {
    const res = await api.put<ApiResponse<Patient>>(`/patients/${id}`, payload);
    return res.data.data;
  },
  async getMyDashboard() {
    const res = await api.get<
      ApiResponse<{
        patient: Patient;
        stats: {
          total_appointments: number;
          upcoming_count: number;
          completed_appointments: number;
          prescriptions_count: number;
          lab_tests_count: number;
        };
        next_appointment: Appointment | null;
        active_queue: QueueEntry | null;
        recent_activity: Appointment[];
        notifications: AppNotification[];
      }>
    >('/patients/me/dashboard');
    return res.data.data;
  },
};

export const appointmentService = {
  async list(params?: Record<string, string | number | boolean | undefined>) {
    const res = await api.get<ApiResponse<Appointment[]>>('/appointments', { params });
    return res.data;
  },
  async create(payload: {
    department_id: number;
    doctor_id: number;
    appointment_date: string;
    time_slot: string;
    start_time?: string;
    symptoms: string;
    visit_type?: string;
    patient_id?: number;
  }) {
    const res = await api.post<ApiResponse<Appointment>>('/appointments', payload);
    return res.data.data;
  },
  async cancel(id: number, reason?: string) {
    const res = await api.post<ApiResponse<Appointment>>(`/appointments/${id}/cancel`, { reason });
    return res.data.data;
  },
  async reschedule(id: number, appointment_date: string, time_slot: string) {
    const res = await api.post<ApiResponse<Appointment>>(`/appointments/${id}/reschedule`, {
      appointment_date,
      time_slot,
    });
    return res.data.data;
  },
  async workflow(
    id: number,
    action: 'check_in' | 'start_consultation' | 'complete' | 'notes',
    payload?: { consultation_notes?: string; diagnosis?: string }
  ) {
    const res = await api.post<ApiResponse<Appointment>>(`/appointments/${id}/workflow`, {
      action,
      ...payload,
    });
    return res.data.data;
  },
};

export const queueService = {
  async list(params?: { date?: string; doctor_id?: number; status?: string }) {
    const res = await api.get<ApiResponse<QueueEntry[]>>('/queue', { params });
    return res.data.data;
  },
  async checkIn(appointmentId: number) {
    const res = await api.post<ApiResponse<QueueEntry>>(`/queue/check-in/${appointmentId}`);
    return res.data.data;
  },
  async callNext(doctorId?: number, date?: string) {
    const res = await api.post<ApiResponse<QueueEntry>>('/queue/call-next', { doctor_id: doctorId, date });
    return res.data.data;
  },
  async updateStatus(entryId: number, status: string) {
    const res = await api.patch<ApiResponse<QueueEntry>>(`/queue/${entryId}/status`, { status });
    return res.data.data;
  },
};

export const clinicalService = {
  async listPrescriptions(patientId?: number) {
    const res = await api.get<ApiResponse<Prescription[]>>('/prescriptions', {
      params: patientId ? { patient_id: patientId } : undefined,
    });
    return res.data.data;
  },
  async createPrescription(payload: {
    appointment_id: number;
    diagnosis: string;
    notes?: string;
    follow_up_date?: string;
    items: Array<{
      medication_name: string;
      dosage: string;
      frequency: string;
      duration: string;
      instructions?: string;
    }>;
  }) {
    const res = await api.post<ApiResponse<Prescription>>('/prescriptions', payload);
    return res.data.data;
  },
  async listMedicalRecords(patientId?: number) {
    const res = await api.get<ApiResponse<MedicalRecord[]>>('/medical-records', {
      params: patientId ? { patient_id: patientId } : undefined,
    });
    return res.data.data;
  },
  async createMedicalRecord(payload: {
    patient_id?: number;
    appointment_id?: number;
    record_type: string;
    title: string;
    summary: string;
    vitals?: Record<string, string>;
  }) {
    const res = await api.post<ApiResponse<MedicalRecord>>('/medical-records', payload);
    return res.data.data;
  },
  async listLabTests(patientId?: number) {
    const res = await api.get<ApiResponse<LabTest[]>>('/lab-tests', {
      params: patientId ? { patient_id: patientId } : undefined,
    });
    return res.data.data;
  },
  async requestLabTest(payload: {
    appointment_id?: number;
    patient_id?: number;
    test_name: string;
    category?: string;
    priority?: string;
    notes?: string;
  }) {
    const res = await api.post<ApiResponse<LabTest>>('/lab-tests', payload);
    return res.data.data;
  },
  async updateLabTest(id: number, payload: Partial<LabTest>) {
    const res = await api.patch<ApiResponse<LabTest>>(`/lab-tests/${id}`, payload);
    return res.data.data;
  },
};

export const notificationService = {
  async list() {
    const res = await api.get<ApiResponse<{ items: AppNotification[]; unread_count: number }>>('/notifications');
    return res.data.data;
  },
  async markRead(id: number) {
    await api.patch(`/notifications/${id}/read`);
  },
  async markAllRead() {
    await api.patch('/notifications/read-all');
  },
};

export const adminService = {
  async getAnalytics() {
    const res = await api.get<
      ApiResponse<{
        summary: {
          total_patients: number;
          total_doctors: number;
          active_doctors: number;
          total_departments: number;
          total_appointments: number;
          todays_appointments: number;
          completed_appointments: number;
          cancelled_appointments: number;
          pending_appointments: number;
          avg_waiting_time: number;
        };
        appointment_trends: Array<{
          date: string;
          label: string;
          total: number;
          completed: number;
          cancelled: number;
          upcoming: number;
        }>;
        department_distribution: Array<{ department: string; appointments: number }>;
        status_distribution: Array<{ status: string; count: number }>;
      }>
    >('/admin/analytics');
    return res.data.data;
  },
  async listUsers(params?: { role?: string; search?: string; page?: number; paginate?: boolean }) {
    const res = await api.get<ApiResponse<User[]>>('/admin/users', { params });
    return res.data;
  },
  async createUser(payload: {
    full_name: string;
    email: string;
    password: string;
    phone?: string;
    role: string;
  }) {
    const res = await api.post<ApiResponse<User>>('/admin/users', payload);
    return res.data.data;
  },
  async updateUser(id: number, payload: { full_name?: string; phone?: string; is_active?: boolean; role?: string }) {
    const res = await api.patch<ApiResponse<User>>(`/admin/users/${id}`, payload);
    return res.data.data;
  },
  async listAuditLogs(params?: { page?: number; per_page?: number; action?: string }) {
    const res = await api.get<ApiResponse<AuditLog[]>>('/admin/audit-logs', { params });
    return res.data;
  },
};

export const aiService = {
  async chat(message: string) {
    const res = await api.post<
      ApiResponse<{
        reply: string;
        mode: string;
        suggested_actions: Array<{ label: string; path: string }>;
      }>
    >('/ai/chat', { message });
    return res.data.data;
  },
};
