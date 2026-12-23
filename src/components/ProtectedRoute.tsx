import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireAdmin = false,
}) => {
  const { user, profile, loading, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container" style={{ padding: '3rem 1rem' }}>
        <div className="card">
          <div className="skeleton" style={{ height: '1.5rem', width: '40%', marginBottom: '1rem' }} />
          <div className="skeleton" style={{ height: '1rem', width: '75%', marginBottom: '0.5rem' }} />
          <div className="skeleton" style={{ height: '1rem', width: '60%' }} />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && (!profile || !isAdmin)) {
    return (
      <div className="container" style={{ padding: '3rem 1rem' }}>
        <div className="alert alert-danger">
          <div>
            <strong>Access Denied</strong>
            <p style={{ margin: '0.25rem 0 0 0' }}>
              Administrator privileges are required to access this page.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
