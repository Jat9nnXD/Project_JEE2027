import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type { Attempt, Result } from '../types/database';

type AttemptRow = Omit<Attempt, 'test'> & {
  test?: { title: string; total_marks: number } | null;
  result?: Result[] | null;
};

export const TestHistoryPage: React.FC = () => {
  const { user } = useAuth();
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    supabase
      .from('attempts')
      .select('*, test:tests(title, total_marks), result:results(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setAttempts((data as AttemptRow[]) ?? []);
        setLoading(false);
      });
  }, [user]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1>Test History</h1>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>
          All your examination attempts, completion statuses, and scorecards.
        </p>
      </div>

      {loading ? (
        <div className="card">
          <div className="skeleton" style={{ height: '2rem', width: '50%' }} />
        </div>
      ) : attempts.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem' }}>
          <p style={{ margin: 0 }}>No examination attempts recorded yet.</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Test Name</th>
                  <th>Started</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th>Accuracy</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => {
                  const res = a.result?.[0];
                  return (
                    <tr key={a.id}>
                      <td><strong>{a.test?.title ?? 'JEE CBT Test'}</strong></td>
                      <td>{new Date(a.started_at).toLocaleString()}</td>
                      <td>
                        <span className={`badge ${a.status === 'in_progress' ? 'badge-warning' : 'badge-success'}`}>
                          {a.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td>{res ? `${res.total_score} / ${res.max_marks}` : '—'}</td>
                      <td>{res ? `${res.accuracy_percent}%` : '—'}</td>
                      <td>
                        {a.status === 'in_progress' ? (
                          <Link to={`/exam/attempt/${a.id}`} className="btn btn-primary btn-sm">
                            Resume
                          </Link>
                        ) : (
                          <Link to={`/results/${a.id}`} className="btn btn-secondary btn-sm">
                            View Result
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
