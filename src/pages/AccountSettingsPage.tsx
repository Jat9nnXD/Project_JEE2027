import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, LogOut } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PasswordStrengthMeter } from '../components/motion';

interface NotificationPrefs {
  dailyStudyReminders: boolean;
  mockTestAlerts: boolean;
  examTimerWarnings: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  dailyStudyReminders: true,
  mockTestAlerts: true,
  examTimerWarnings: true,
};

function readNotifPrefs(prefsKey: string | null): NotificationPrefs {
  if (!prefsKey) return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(prefsKey);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return {
      dailyStudyReminders: parsed.dailyStudyReminders ?? true,
      mockTestAlerts: parsed.mockTestAlerts ?? true,
      examTimerWarnings: parsed.examTimerWarnings ?? true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export const AccountSettingsPage: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { locale, setLocale } = useI18n();
  const { user, updatePassword, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const prefsKey = user ? `easy_learns_notif_prefs_${user.id}` : null;
  const [newPassword, setNewPassword] = useState('');
  const [updating, setUpdating] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPrefs>(() => readNotifPrefs(prefsKey));

  const togglePref = (key: keyof NotificationPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    if (prefsKey) {
      try {
        localStorage.setItem(prefsKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    }
    showToast('Notification preferences saved.', 'success');
  };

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

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <Bell size={18} style={{ color: 'var(--accent-primary)' }} />
          <h3 style={{ margin: 0 }}>Notification Preferences</h3>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', cursor: 'pointer' }}>
            <div>
              <div style={{ fontWeight: 500, fontSize: '0.92rem' }}>Daily Study Planner Reminders</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Show pending planner tasks in the topbar notification bell</div>
            </div>
            <input
              type="checkbox"
              checked={prefs.dailyStudyReminders}
              onChange={() => togglePref('dailyStudyReminders')}
            />
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', cursor: 'pointer' }}>
            <div>
              <div style={{ fontWeight: 500, fontSize: '0.92rem' }}>Mock Test Availability Alerts</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Highlight newly published JEE Main mock papers on the dashboard</div>
            </div>
            <input
              type="checkbox"
              checked={prefs.mockTestAlerts}
              onChange={() => togglePref('mockTestAlerts')}
            />
          </label>

          <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', cursor: 'pointer' }}>
            <div>
              <div style={{ fontWeight: 500, fontSize: '0.92rem' }}>Exam Timer Threshold Warnings</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Display 30m, 15m, and 5m remaining alerts during active CBT exams</div>
            </div>
            <input
              type="checkbox"
              checked={prefs.examTimerWarnings}
              onChange={() => togglePref('examTimerWarnings')}
            />
          </label>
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
            <PasswordStrengthMeter password={newPassword} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={updating}>
            {updating ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ margin: 0 }}>Session</h3>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Sign out of your Easy Learns account on this device.
          </p>
        </div>
        <button type="button" className="btn btn-danger" onClick={handleLogout}>
          <LogOut size={16} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
};
