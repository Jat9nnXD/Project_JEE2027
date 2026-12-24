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
  accuracy_percent: number;
  correct_count: number;
  incorrect_count: number;
  created_at: string;
  tests: {
    title: string;
    category: string;
  } | null;
}

export const LeaderboardPage: React.FC = () => {
  const { user, profile } = useAuth();
  const [results, setResults] = useState<ResultEntry[]>([]);
  const [loading, setLoading] = useState(() => Boolean(supabase && user));

  useEffect(() => {
    const loadResults = async () => {
      const client = supabase;
      if (!client || !user) return;

      const { data } = await client
        .from('results')
        .select('id, attempt_id, total_score, max_marks, accuracy_percent, correct_count, incorrect_count, created_at, tests(title, category)')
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
    results.length > 0 ? Math.max(...results.map((r) => Number(r.accuracy_percent))).toFixed(1) : '0.0';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <h1 style={{ marginBottom: '0.25rem' }}>Leaderboard &amp; Personal Rankings</h1>
          <p style={{ margin: 0, fontSize: '0.92rem' }}>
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
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            <Trophy size={16} style={{ color: 'var(--accent-primary)' }} />
            <span>Personal Best Score</span>
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.35rem' }}>
            {loading ? '...' : bestScore}
          </div>
        </div>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            <Award size={16} style={{ color: 'var(--accent-primary)' }} />
            <span>Average Score</span>
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.35rem' }}>
            {loading ? '...' : avgScore}
          </div>
        </div>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            <Target size={16} style={{ color: 'var(--accent-primary)' }} />
            <span>Best Accuracy</span>
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.35rem' }}>
            {loading ? '...' : `${bestAccuracy}%`}
          </div>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.02rem', fontWeight: 600, margin: 0 }}>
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
          <div className="table-wrap">
            <table className="data-table">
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
                      <span className={`badge ${idx === 0 ? 'badge-info' : 'badge-neutral'}`}>
                        #{idx + 1}
                      </span>
                    </td>
                    <td style={{ fontWeight: 500 }}>{entry.tests?.title || 'Mock Test'}</td>
                    <td style={{ textTransform: 'capitalize' }}>
                      {(entry.tests?.category || 'mock').replace(/_/g, ' ')}
                    </td>
                    <td className="tabular-nums" style={{ fontWeight: 600 }}>
                      {entry.total_score} / {entry.max_marks}
                    </td>
                    <td className="tabular-nums">{Number(entry.accuracy_percent).toFixed(1)}%</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                      {new Date(entry.created_at).toLocaleDateString()}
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
