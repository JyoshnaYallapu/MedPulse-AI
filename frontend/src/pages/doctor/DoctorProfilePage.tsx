import React, { useState } from 'react';
import { Save, UserCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { doctorService } from '../../services/hospitalService';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../utils/format';

export const DoctorProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const doctor = user?.doctor;
  const { showToast } = useToast();

  const [form, setForm] = useState({
    full_name: doctor?.full_name || user?.full_name || '',
    phone: doctor?.phone || user?.phone || '',
    qualification: doctor?.qualification || '',
    room_number: doctor?.room_number || '',
    experience_years: doctor?.experience_years ?? 5,
    consultation_fee: doctor?.consultation_fee ?? 500,
    avg_consultation_minutes: doctor?.avg_consultation_minutes ?? 15,
    bio: doctor?.bio || '',
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctor) return;
    setSaving(true);
    try {
      await doctorService.update(doctor.id, form);
      await refreshUser();
      showToast('Doctor profile updated.', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <UserCircle className="h-5 w-5 text-sky-600" />
          Doctor Profile
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {doctor?.department_name} • License: <span className="font-mono">{doctor?.license_number}</span>
        </p>
      </div>

      <form onSubmit={handleSave} className="card p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Full Name</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Phone</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Qualification</label>
            <input
              type="text"
              value={form.qualification}
              onChange={(e) => setForm({ ...form, qualification: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Room Number</label>
            <input
              type="text"
              value={form.room_number}
              onChange={(e) => setForm({ ...form, room_number: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Avg. Consultation Minutes (Queue ETA)</label>
            <input
              type="number"
              min={5}
              max={60}
              value={form.avg_consultation_minutes}
              onChange={(e) => setForm({ ...form, avg_consultation_minutes: Number(e.target.value) })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Consultation Fee (₹)</label>
            <input
              type="number"
              min={0}
              value={form.consultation_fee}
              onChange={(e) => setForm({ ...form, consultation_fee: Number(e.target.value) })}
              className="input-field"
            />
          </div>
        </div>
        <div>
          <label className="label-text">Professional Bio</label>
          <textarea
            rows={3}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            className="input-field"
          />
        </div>
        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
};
