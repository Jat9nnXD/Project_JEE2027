import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PasswordStrengthMeter } from '../components/motion';

export const RegisterPage: React.FC = () => {
  const { signUpWithEmail, signInWithGoogle, isConfigured } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [targetYear, setTargetYear] = useState('2027');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    const { error, needsVerification } = await signUpWithEmail(
      email.trim(),
      password,
      fullName.trim(),
      Number(targetYear) || undefined
    );
    setSubmitting(false);

    if (error) {
      setErrorMsg(error);
      return;
    }

    if (needsVerification) {
      setSuccessMsg(
        'Registration successful! Please check your email inbox and click the verification link before logging in.'
      );
    } else {
      setSuccessMsg('Account created! Redirecting to your dashboard...');
    }
  };

  return (
    <div className="container" style={{ maxWidth: '460px', paddingTop: '2.5rem' }}>
      <div className="card">
        <h1 style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>Create Student Account</h1>
        <p style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>
          Free access to JEE Main Paper 1 CBT mock tests, PYQs, and analytics.
        </p>

        {errorMsg && (
          <div className="alert alert-danger" style={{ marginBottom: '1rem' }}>
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="alert alert-info" style={{ marginBottom: '1rem' }}>
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="reg-name" className="form-label">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              className="form-input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              placeholder="e.g. Aarav Sharma"
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-email" className="form-label">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="aspirant@example.com"
            />
          </div>

          <div className="form-group">
            <label htmlFor="reg-year" className="form-label">
              Target JEE Main Year
            </label>
            <select
              id="reg-year"
              className="form-select"
              value={targetYear}
              onChange={(e) => setTargetYear(e.target.value)}
            >
              <option value="2026">JEE Main 2026</option>
              <option value="2027">JEE Main 2027</option>
              <option value="2028">JEE Main 2028</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="reg-password" className="form-label">
              Password (min 8 characters)
            </label>
            <input
              id="reg-password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="••••••••"
            />
            <PasswordStrengthMeter password={password} />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={submitting || !isConfigured}
          >
            <UserPlus size={16} />
            <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
          </button>
        </form>

        <div style={{ margin: '1rem 0', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          OR
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          style={{ width: '100%' }}
          onClick={async () => {
            setErrorMsg(null);
            const { error } = await signInWithGoogle();
            if (error) setErrorMsg(error);
          }}
          disabled={!isConfigured}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
            <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1C3.3 21.4 7.3 24 12 24z" />
            <path fill="#FBBC05" d="M5.3 14.3c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3V6.6H1.3C.5 8.2 0 10.1 0 12s.5 3.8 1.3 5.4l4-3.1z" />
            <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.3 0 3.3 2.6 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
          </svg>
          <span>Sign up with Google</span>
        </button>

        <p style={{ marginTop: '1.25rem', marginBottom: 0, textAlign: 'center', fontSize: '0.88rem' }}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
};
