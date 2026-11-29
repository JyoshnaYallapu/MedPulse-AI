import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, Calendar, CheckCircle2, Clock, Stethoscope } from 'lucide-react';
import { appointmentService, departmentService, doctorService } from '../../services/hospitalService';
import type { Appointment, Department, Doctor, TimeSlot } from '../../types';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../utils/format';
import { AppointmentReceiptModal } from '../../components/AppointmentReceiptModal';
import { SkeletonBox } from '../../components/Skeleton';

export const BookAppointmentPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialDoctorId = Number(searchParams.get('doctorId') || 0);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [slotsMessage, setSlotsMessage] = useState('');

  const [departmentId, setDepartmentId] = useState<number>(0);
  const [doctorId, setDoctorId] = useState<number>(initialDoctorId);
  const [appointmentDate, setAppointmentDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [visitType, setVisitType] = useState<string>('In-Person');
  const [symptoms, setSymptoms] = useState<string>('');

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);

  const { showToast } = useToast();

  useEffect(() => {
    const loadInitial = async () => {
      try {
        const [depts, docs] = await Promise.all([departmentService.list(), doctorService.list()]);
        setDepartments(depts);
        setDoctors(docs);

        if (initialDoctorId) {
          const matchedDoc = docs.find((d) => d.id === initialDoctorId);
          if (matchedDoc) {
            setDepartmentId(matchedDoc.department_id);
            setDoctorId(matchedDoc.id);
          }
        } else if (depts.length > 0) {
          setDepartmentId(depts[0].id);
        }
      } catch (err) {
        showToast(getErrorMessage(err, 'Failed to load departments/doctors'), 'error');
      } finally {
        setLoadingInit(false);
      }
    };
    loadInitial();
  }, [initialDoctorId, showToast]);

  const filteredDoctors = departmentId ? doctors.filter((d) => d.department_id === departmentId) : doctors;

  useEffect(() => {
    if (departmentId && filteredDoctors.length > 0 && !filteredDoctors.some((d) => d.id === doctorId)) {
      setDoctorId(filteredDoctors[0].id);
    }
  }, [departmentId, filteredDoctors, doctorId]);

  useEffect(() => {
    const loadSlots = async () => {
      if (!doctorId || !appointmentDate) {
        setSlots([]);
        return;
      }
      setLoadingSlots(true);
      setSelectedSlot(null);
      setSlotsMessage('');
      try {
        const res = await doctorService.getSlots(doctorId, appointmentDate);
        setSlots(res.slots || []);
        setSlotsMessage(res.message || '');
      } catch (err) {
        setSlots([]);
        setSlotsMessage(getErrorMessage(err, 'Failed to load time slots'));
      } finally {
        setLoadingSlots(false);
      }
    };
    loadSlots();
  }, [doctorId, appointmentDate]);

  const selectedDoctor = doctors.find((d) => d.id === doctorId);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!departmentId || !doctorId || !appointmentDate || !selectedSlot) {
      showToast('Please select department, doctor, date, and an available time slot.', 'error');
      return;
    }
    if (symptoms.trim().length < 3) {
      showToast('Please enter your symptoms or reason for visit.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const booked = await appointmentService.create({
        department_id: departmentId,
        doctor_id: doctorId,
        appointment_date: appointmentDate,
        time_slot: selectedSlot.time_slot,
        start_time: selectedSlot.start_time,
        visit_type: visitType,
        symptoms: symptoms.trim(),
      });
      showToast('Appointment booked successfully!', 'success');
      setConfirmedAppt(booked);
      setSymptoms('');
      setSelectedSlot(null);
      // Refresh slots immediately to reflect booking
      const updated = await doctorService.getSlots(doctorId, appointmentDate);
      setSlots(updated.slots || []);
    } catch (err) {
      showToast(getErrorMessage(err, 'Booking failed'), 'error');
      // Refresh slots on conflict
      const updated = await doctorService.getSlots(doctorId, appointmentDate);
      setSlots(updated.slots || []);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="card p-6 space-y-4">
        <SkeletonBox className="h-6 w-48" />
        <SkeletonBox className="h-32 w-full" />
      </div>
    );
  }

  const todayMin = new Date().toISOString().split('T')[0];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Book an Appointment</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Select a department, choose a specialist, pick a date, and reserve a live available time slot.
        </p>
      </div>

      <form onSubmit={handleBook} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Step 1 & 2 */}
          <div className="card p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-sky-600" /> 1. Department
                </label>
                <select
                  value={departmentId}
                  onChange={(e) => {
                    setDepartmentId(Number(e.target.value));
                    setDoctorId(0);
                  }}
                  className="input-field"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.floor || 'OPD'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-text flex items-center gap-1.5">
                  <Stethoscope className="h-3.5 w-3.5 text-sky-600" /> 2. Specialist Doctor
                </label>
                <select
                  value={doctorId}
                  onChange={(e) => setDoctorId(Number(e.target.value))}
                  className="input-field"
                >
                  {filteredDoctors.length === 0 ? (
                    <option value={0}>No active doctors in this department</option>
                  ) : (
                    filteredDoctors.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.full_name} — {doc.specialization}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-sky-600" /> 3. Appointment Date
                </label>
                <input
                  type="date"
                  min={todayMin}
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label className="label-text">Visit Type</label>
                <select value={visitType} onChange={(e) => setVisitType(e.target.value)} className="input-field">
                  <option value="In-Person">In-Person Consultation</option>
                  <option value="Follow-Up">Follow-Up Visit</option>
                  <option value="Emergency">Urgent / Priority</option>
                </select>
              </div>
            </div>
          </div>

          {/* Step 4: Slots */}
          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <label className="label-text mb-0 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-sky-600" /> 4. Select Available Time Slot
              </label>
              <span className="text-xs text-slate-400">
                {slots.filter((s) => s.is_available).length} slots open
              </span>
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <SkeletonBox key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-sm text-slate-500">
                {slotsMessage || 'No slots available for this doctor on the selected date. Please pick another day.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {slots.map((slot) => {
                  const isSelected = selectedSlot?.time_slot === slot.time_slot;
                  return (
                    <button
                      key={slot.time_slot}
                      type="button"
                      disabled={!slot.is_available}
                      onClick={() => setSelectedSlot(slot)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-medium border transition-all ${
                        !slot.is_available
                          ? 'bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-400 line-through cursor-not-allowed'
                          : isSelected
                            ? 'bg-navy-900 dark:bg-sky-600 text-white border-navy-900 dark:border-sky-600 shadow-sm'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-400'
                      }`}
                    >
                      {slot.time_slot}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Symptoms */}
          <div className="card p-6 space-y-3">
            <label className="label-text">5. Symptoms / Reason for Visit *</label>
            <textarea
              rows={3}
              required
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="Briefly describe your symptoms or reason for consultation..."
              className="input-field"
            />
          </div>
        </div>

        {/* Summary Card */}
        <div className="space-y-4">
          <div className="card p-6 space-y-4 sticky top-24">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
              Booking Summary
            </h3>

            {selectedDoctor ? (
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs text-slate-400">Specialist</p>
                  <p className="font-semibold text-slate-900 dark:text-white">{selectedDoctor.full_name}</p>
                  <p className="text-xs text-slate-500">{selectedDoctor.qualification}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Department & Room</p>
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedDoctor.department_name} • Room {selectedDoctor.room_number}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Date & Time</p>
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    {appointmentDate} • {selectedSlot ? selectedSlot.time_slot : 'Not selected'}
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-500">Consultation Fee</span>
                  <span className="text-base font-bold text-navy-900 dark:text-sky-400">
                    ₹{selectedDoctor.consultation_fee}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Select a doctor to preview details.</p>
            )}

            <button
              type="submit"
              disabled={submitting || !selectedSlot}
              className="btn-primary w-full py-2.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Confirming Booking...' : 'Confirm Appointment'}
            </button>
          </div>
        </div>
      </form>

      <AppointmentReceiptModal appointment={confirmedAppt} onClose={() => setConfirmedAppt(null)} />
    </div>
  );
};
