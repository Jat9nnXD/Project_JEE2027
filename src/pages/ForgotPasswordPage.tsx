import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const ForgotPasswordPage: React.FC = () => {
  const { sendPasswordReset, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    const { error } = await sendPasswordReset(email.trim());
    setSubmitting(false);
    if (error) {
      setErrorMsg(error);
    } else {
      setSent(true);
    }
  };

  return (
    <div className="container" style={{ maxWidth: '440px', paddingTop: '2.5rem' }}>
      <div className="card">
        <h1 style={{ fontSize: '1.4rem', marginBottom: '0.25rem' }}>Reset Password</h1>
        <p style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>
          Enter your registered email address to receive a password reset link.
        </p>

        {errorMsg && (
          <div className="alert alert-danger" style={{ marginBottom: '1rem' }}>
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}

        {sent ? (
          <div className="alert alert-info">
            <CheckCircle2 size={18} />
            <span>
              If an account exists for <strong>{email}</strong>, a password reset link has been sent.
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="reset-email" className="form-label">
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={submitting || !isConfigured}
            >
              {submitting ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}

        <p style={{ marginTop: '1rem', marginBottom: 0, textAlign: 'center', fontSize: '0.88rem' }}>
          <Link to="/login">Back to Login</Link>
        </p>
      </div>
    </div>
  );
};
