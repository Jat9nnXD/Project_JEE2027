import React, { useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const AccountSettingsPage: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { locale, setLocale } = useI18n();
  const { updatePassword } = useAuth();
  const { showToast } = useToast();

  const [newPassword, setNewPassword] = useState('');
  const [updating, setUpdating] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('Password must be at least 8 characters', 'error');
      return;
    }
    setUpdating(true);
    const { error } = await updatePassword(newPassword);
    setUpdating(false);
    if (error) {
      showToast(error, 'error');
      return;
    }
    setNewPassword('');
    showToast('Password updated successfully', 'success');
  };

  return (
    <div style={{ maxWidth: '640px', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1>Account Settings</h1>

      <div className="card">
        <h3>Appearance &amp; Language</h3>
        <div className="grid-2" style={{ marginTop: '0.75rem' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="set-theme" className="form-label">Theme</label>
            <select
              id="set-theme"
              className="form-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="set-lang" className="form-label">Interface Language</label>
            <select
              id="set-lang"
              className="form-select"
              value={locale}
              onChange={(e) => setLocale(e.target.value as 'en' | 'hi')}
            >
              <option value="en">English</option>
              <option value="hi">Hindi (Preview)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Change Password</h3>
        <form onSubmit={handlePasswordChange} style={{ marginTop: '0.75rem' }}>
          <div className="form-group">
            <label htmlFor="set-pw" className="form-label">New Password (min 8 characters)</label>
            <input
              id="set-pw"
              type="password"
              className="form-input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={updating}>
            {updating ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
};
