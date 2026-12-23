import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const ProfilePage: React.FC = () => {
  const { profile, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState('');
  const [targetYear, setTargetYear] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setTargetYear(profile.target_year ? String(profile.target_year) : '');
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !profile) return;
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        target_year: targetYear ? Number(targetYear) : null,
      })
      .eq('id', profile.id);
    setSaving(false);

    if (error) {
      showToast(error.message, 'error');
      return;
    }
    await refreshProfile();
    showToast('Profile updated', 'success');
  };

  return (
    <div style={{ maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1>Student Profile</h1>
      <div className="card">
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label" htmlFor="prof-email">Email</label>
            <input id="prof-email" className="form-input" value={profile?.email ?? ''} disabled />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="prof-role">Account Role</label>
            <input id="prof-role" className="form-input" value={profile?.role ?? 'student'} disabled />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="prof-name">Full Name</label>
            <input
              id="prof-name"
              className="form-input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="prof-year">Target JEE Main Year</label>
            <select
              id="prof-year"
              className="form-select"
              value={targetYear}
              onChange={(e) => setTargetYear(e.target.value)}
            >
              <option value="">Not specified</option>
              <option value="2026">2026</option>
              <option value="2027">2027</option>
              <option value="2028">2028</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>
    </div>
  );
};
