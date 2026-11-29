export type UserRole = 'patient' | 'doctor' | 'admin';

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone?: string | null;
  role: UserRole;
  is_active: boolean;
  last_login_at?: string | null;
  created_at?: string | null;
  patient?: Patient;
  doctor?: Doctor;
}

export interface Department {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  floor?: string | null;
  phone_extension?: string | null;
  is_active: boolean;
  doctor_count?: number;
  appointment_count?: number;
}

export interface DoctorAvailability {
  id?: number;
  doctor_id?: number;
  day_of_week: number;
  day_name?: string;
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
  is_active: boolean;
}

export interface Doctor {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  is_active: boolean;
  department_id: number;
  department_name: string;
  department_code?: string;
  specialization: string;
  qualification?: string | null;
  license_number: string;
  experience_years: number;
  consultation_fee: number;
  room_number?: string | null;
  bio?: string | null;
  avg_consultation_minutes: number;
  is_available_today: boolean;
  availabilities?: DoctorAvailability[];
}

export interface Patient {
  id: number;
  user_id: number;
  patient_code: string;
  full_name: string;
  email: string;
  phone?: string | null;
  is_active: boolean;
  date_of_birth?: string | null;
  gender?: string | null;
  blood_group?: string | null;
  address?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  allergies?: string | null;
  chronic_conditions?: string | null;
  insurance_provider?: string | null;
  insurance_number?: string | null;
  created_at?: string | null;
}

export interface TimeSlot {
  start_time: string;
  end_time: string;
  time_slot: string;
  is_available: boolean;
  is_booked: boolean;
  is_past: boolean;
}

export interface QueueEntry {
  id: number;
  appointment_id: number;
  appointment_code?: string | null;
  time_slot?: string | null;
  doctor_id: number;
  doctor_name?: string | null;
  department_name?: string | null;
  room_number?: string | null;
  patient_id: number;
  patient_name?: string | null;
  patient_code?: string | null;
  queue_date: string;
  queue_number: number;
  token_display: string;
  status: 'Waiting' | 'Called' | 'In consultation' | 'Completed' | 'Skipped';
  priority: number;
  estimated_wait_minutes: number;
  position_in_queue?: number | null;
  patients_ahead?: number;
  doctor_available?: boolean;
  called_at?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
}

export interface PrescriptionItem {
  id?: number;
  medication_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string | null;
}

export interface Prescription {
  id: number;
  prescription_code: string;
  appointment_id: number;
  appointment_code?: string | null;
  patient_id: number;
  patient_name?: string | null;
  doctor_id: number;
  doctor_name?: string | null;
  department_name?: string | null;
  diagnosis: string;
  notes?: string | null;
  follow_up_date?: string | null;
  items: PrescriptionItem[];
  created_at?: string | null;
}

export interface LabTest {
  id: number;
  test_code: string;
  patient_id: number;
  patient_name?: string | null;
  doctor_id?: number | null;
  doctor_name?: string | null;
  appointment_id?: number | null;
  test_name: string;
  category: string;
  status: string;
  priority: string;
  result_summary?: string | null;
  result_value?: string | null;
  reference_range?: string | null;
  notes?: string | null;
  requested_at?: string | null;
  completed_at?: string | null;
}

export interface MedicalRecord {
  id: number;
  record_code: string;
  patient_id: number;
  patient_name?: string | null;
  doctor_id?: number | null;
  doctor_name?: string | null;
  appointment_id?: number | null;
  record_type: string;
  title: string;
  summary: string;
  vitals?: Record<string, string> | null;
  recorded_at?: string | null;
}

export interface Appointment {
  id: number;
  appointment_code: string;
  patient_id: number;
  patient_name?: string | null;
  patient_code?: string | null;
  patient_phone?: string | null;
  patient_email?: string | null;
  doctor_id: number;
  doctor_name?: string | null;
  doctor_specialization?: string | null;
  doctor_room?: string | null;
  consultation_fee?: number | null;
  department_id: number;
  department_name?: string | null;
  appointment_date: string;
  time_slot: string;
  start_time: string;
  end_time: string;
  status: string;
  visit_type: string;
  symptoms?: string | null;
  consultation_notes?: string | null;
  diagnosis?: string | null;
  cancellation_reason?: string | null;
  booked_at?: string | null;
  queue_entry?: QueueEntry | null;
  prescription?: Prescription | null;
  lab_tests?: LabTest[];
}

export interface AppNotification {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  related_entity_type?: string | null;
  related_entity_id?: number | null;
  created_at: string;
}

export interface AuditLog {
  id: number;
  actor_user_id?: number | null;
  actor_email?: string | null;
  actor_role?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  details?: string | null;
  ip_address?: string | null;
  created_at: string;
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
}
