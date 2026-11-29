import React, { useState } from 'react';
import { Save, UserCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { patientService } from '../../services/hospitalService';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../utils/format';

export const PatientProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const patient = user?.patient;
  const { showToast } = useToast();

  const [form, setForm] = useState({
    full_name: patient?.full_name || user?.full_name || '',
    phone: patient?.phone || user?.phone || '',
    date_of_birth: patient?.date_of_birth || '',
    gender: patient?.gender || '',
    blood_group: patient?.blood_group || '',
    address: patient?.address || '',
    emergency_contact_name: patient?.emergency_contact_name || '',
    emergency_contact_phone: patient?.emergency_contact_phone || '',
    allergies: patient?.allergies || '',
    chronic_conditions: patient?.chronic_conditions || '',
    insurance_provider: patient?.insurance_provider || '',
    insurance_number: patient?.insurance_number || '',
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient) return;
    setSaving(true);
    try {
      await patientService.update(patient.id, form);
      await refreshUser();
      showToast('Profile updated successfully.', 'success');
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
          Patient Profile
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Patient ID: <span className="font-mono font-semibold">{patient?.patient_code}</span> • {user?.email}
        </p>
      </div>

      <form onSubmit={handleSave} className="card p-6 space-y-5">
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
            <label className="label-text">Phone Number</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Date of Birth</label>
            <input
              type="date"
              value={form.date_of_birth}
              onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Gender</label>
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="input-field"
            >
              <option value="">Select</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="label-text">Blood Group</label>
            <select
              value={form.blood_group}
              onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
              className="input-field"
            >
              <option value="">Select</option>
              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Emergency Contact Name</label>
            <input
              type="text"
              value={form.emergency_contact_name}
              onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Emergency Contact Phone</label>
            <input
              type="text"
              value={form.emergency_contact_phone}
              onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Known Allergies</label>
            <input
              type="text"
              value={form.allergies}
              onChange={(e) => setForm({ ...form, allergies: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Chronic Conditions</label>
            <input
              type="text"
              value={form.chronic_conditions}
              onChange={(e) => setForm({ ...form, chronic_conditions: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Insurance Provider</label>
            <input
              type="text"
              value={form.insurance_provider}
              onChange={(e) => setForm({ ...form, insurance_provider: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Insurance Number</label>
            <input
              type="text"
              value={form.insurance_number}
              onChange={(e) => setForm({ ...form, insurance_number: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};
