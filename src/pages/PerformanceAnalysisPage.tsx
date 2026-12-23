import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type { Result } from '../types/database';

export const PerformanceAnalysisPage: React.FC = () => {
  const { user } = useAuth();
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    supabase
      .from('results')
      .select('*, test:tests(title, category)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        setResults((data as Result[]) ?? []);
        setLoading(false);
      });
  }, [user]);

  if (loading) {
    return (
      <div className="card">
        <div className="skeleton" style={{ height: '2rem', width: '40%' }} />
      </div>
    );
  }

  const totalAttemptedQs = results.reduce((s, r) => s + r.correct_count + r.incorrect_count, 0);
  const totalTime = results.reduce((s, r) => s + r.time_spent_seconds, 0);
  const avgTimePerQ = totalAttemptedQs > 0 ? Math.round(totalTime / totalAttemptedQs) : 0;

  const subjectAgg: Record<string, { correct: number; incorrect: number; unattempted: number; score: number; max: number }> = {};
  for (const r of results) {
    for (const [subj, b] of Object.entries(r.subject_breakdown || {})) {
      if (!subjectAgg[subj]) {
        subjectAgg[subj] = { correct: 0, incorrect: 0, unattempted: 0, score: 0, max: 0 };
      }
      subjectAgg[subj].correct += b.correct;
      subjectAgg[subj].incorrect += b.incorrect;
      subjectAgg[subj].unattempted += b.unattempted;
      subjectAgg[subj].score += Number(b.score);
      subjectAgg[subj].max += Number(b.max_marks);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1>Detailed Performance Analysis</h1>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>
          Historical analytics computed exclusively from your submitted examination attempts.
        </p>
      </div>

      {results.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem' }}>
          <p style={{ margin: 0 }}>Complete at least one test to view detailed analytics.</p>
        </div>
      ) : (
        <>
          <div className="grid-3">
            <div className="card">
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Evaluated Attempts</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{results.length}</div>
            </div>
            <div className="card">
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Avg Time / Attempted Question</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{avgTimePerQ}s</div>
            </div>
            <div className="card">
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Latest Accuracy</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>
                {results[results.length - 1].accuracy_percent}%
              </div>
            </div>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.85rem' }}>Subject-wise Accuracy &amp; Strengths</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Cumulative Score</th>
                    <th>Correct</th>
                    <th>Incorrect</th>
                    <th>Unattempted</th>
                    <th>Accuracy</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(subjectAgg).map(([subj, d]) => {
                    const att = d.correct + d.incorrect;
                    const acc = att > 0 ? Math.round((d.correct / att) * 1000) / 10 : 0;
                    return (
                      <tr key={subj}>
                        <td><strong>{subj}</strong></td>
                        <td>{d.score} / {d.max}</td>
                        <td style={{ color: 'var(--status-success)' }}>{d.correct}</td>
                        <td style={{ color: 'var(--status-danger)' }}>{d.incorrect}</td>
                        <td>{d.unattempted}</td>
                        <td><strong>{acc}%</strong></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="alert alert-info">
            <span>
              Note: JEE CBT reports raw scores and accuracy based on your submitted attempts. It
              does not estimate official NTA percentiles, which require multi-shift normalization
              across all exam candidates.
            </span>
          </div>
        </>
      )}
    </div>
  );
};
