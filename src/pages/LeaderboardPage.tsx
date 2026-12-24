import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Award, Target, FileText, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

interface ResultEntry {
  id: string;
  attempt_id: string;
  total_score: number;
  max_marks: number;
  accuracy_pct: number;
  correct_count: number;
  incorrect_count: number;
  calculated_at: string;
  tests: {
    title: string;
    category: string;
  } | null;
}

export const LeaderboardPage: React.FC = () => {
  const { user, profile } = useAuth();
  const [results, setResults] = useState<ResultEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadResults = async () => {
      const client = supabase;
      if (!client || !user) {
        setLoading(false);
        return;
      }
      const { data } = await client
        .from('results')
        .select('id, attempt_id, total_score, max_marks, accuracy_pct, correct_count, incorrect_count, calculated_at, tests(title, category)')
        .eq('user_id', user.id)
        .order('total_score', { ascending: false })
        .limit(25);

      const formatted = ((data as unknown as ResultEntry[]) ?? []).map((row) => ({
        ...row,
        tests: Array.isArray(row.tests) ? (row.tests[0] ?? null) : row.tests,
      }));
      setResults(formatted);
      setLoading(false);
    };
    loadResults();
  }, [user]);

  const bestScore = results.length > 0 ? Math.max(...results.map((r) => Number(r.total_score))) : 0;
  const avgScore =
    results.length > 0
      ? Math.round(results.reduce((acc, r) => acc + Number(r.total_score), 0) / results.length)
      : 0;
  const bestAccuracy =
    results.length > 0 ? Math.max(...results.map((r) => Number(r.accuracy_pct))).toFixed(1) : '0.0';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Leaderboard &amp; Personal Rankings</h1>
          <p className="page-subtitle">
            Your verified top scores and personal best performances across attempted tests.
          </p>
        </div>
        <Link to="/tests" className="btn btn-primary">
          <FileText size={16} />
          <span>Attempt New Test</span>
        </Link>
      </div>

      <div className="alert alert-info" style={{ alignItems: 'flex-start' }}>
        <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Privacy-Protected Rankings:</strong> Student results are protected by Supabase Row Level Security
          (<code>results_select_own_or_admin</code>), so cross-student comparison scores are not exposed publicly.
          Your verified personal bests are ranked below.
        </div>
      </div>

      <div className="grid-3">
        <div className="stat-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Trophy size={16} style={{ color: 'var(--accent-primary)' }} />
            <span className="stat-label">Personal Best Score</span>
          </div>
          <span className="stat-value">{loading ? '...' : bestScore}</span>
        </div>
        <div className="stat-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Award size={16} style={{ color: 'var(--accent-primary)' }} />
            <span className="stat-label">Average Score</span>
          </div>
          <span className="stat-value">{loading ? '...' : avgScore}</span>
        </div>
        <div className="stat-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Target size={16} style={{ color: 'var(--accent-primary)' }} />
            <span className="stat-label">Best Accuracy</span>
          </div>
          <span className="stat-value">{loading ? '...' : `${bestAccuracy}%`}</span>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.02rem', fontWeight: 600 }}>
            Top Attempt Rankings — {profile?.full_name || 'Candidate'}
          </h2>
          <span className="badge badge-neutral">{results.length} attempts</span>
        </div>

        {loading ? (
          <div className="skeleton" style={{ height: 140 }} />
        ) : results.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>
              No completed test attempts yet. Complete a mock test or PYQ paper to appear on your personal leaderboard.
            </p>
            <Link to="/tests" className="btn btn-primary">
              Browse Mock Tests
            </Link>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Test Name</th>
                  <th>Category</th>
                  <th>Score</th>
                  <th>Accuracy</th>
                  <th>Date</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {results.map((entry, idx) => (
                  <tr key={entry.id}>
                    <td>
                      <span className={`badge ${idx === 0 ? 'badge-accent' : 'badge-neutral'}`}>
                        #{idx + 1}
                      </span>
                    </td>
                    <td style={{ fontWeight: 500 }}>{entry.tests?.title || 'Mock Test'}</td>
                    <td style={{ textTransform: 'capitalize' }}>
                      {(entry.tests?.category || 'mock').replace(/_/g, ' ')}
                    </td>
                    <td style={{ fontWeight: 600 }}>
                      {entry.total_score} / {entry.max_marks}
                    </td>
                    <td>{Number(entry.accuracy_pct).toFixed(1)}%</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                      {new Date(entry.calculated_at).toLocaleDateString()}
                    </td>
                    <td>
                      <Link to={`/results/${entry.attempt_id}`} className="btn btn-ghost btn-sm">
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
