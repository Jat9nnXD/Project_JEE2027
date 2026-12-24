import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, XCircle, MinusCircle, AlertTriangle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { MathText } from '../components/MathText';
import type { AttemptReviewItem, Result } from '../types/database';

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export const ExamResultsPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [result, setResult] = useState<Result | null>(null);
  const [reviewItems, setReviewItems] = useState<AttemptReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  useEffect(() => {
    const client = supabase;
    if (!client || !attemptId) {
      setLoading(false);
      return;
    }

    const load = async () => {
      setLoading(true);
      const [{ data: resData }, { data: revData }] = await Promise.all([
        client
          .from('results')
          .select('*, test:tests(title, category, exam_year, session, shift)')
          .eq('attempt_id', attemptId)
          .single(),
        client.rpc('get_attempt_review', { p_attempt_id: attemptId }),
      ]);

      setResult((resData as Result) ?? null);
      setReviewItems((revData as AttemptReviewItem[]) ?? []);
      setLoading(false);
    };

    load();
  }, [attemptId]);

  if (loading) {
    return (
      <div className="card">
        <div className="skeleton" style={{ height: '2rem', width: '45%', marginBottom: '1rem' }} />
        <div className="skeleton" style={{ height: '6rem', width: '100%' }} />
      </div>
    );
  }

  if (!result) {
    return (
      <div className="alert alert-danger">
        Result not found or attempt has not been finalized yet.
      </div>
    );
  }

  const subjects = Array.from(new Set(reviewItems.map((i) => i.subject_name)));
  const filteredReview =
    subjectFilter === 'all'
      ? reviewItems
      : reviewItems.filter((i) => i.subject_name === subjectFilter);

  const qResultMap = new Map(
    (result.question_results ?? []).map((qr) => [qr.question_id, qr])
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <span className="badge badge-success" style={{ marginBottom: '0.35rem' }}>
            Server-Evaluated Result
          </span>
          <h1 style={{ margin: 0 }}>{result.test?.title ?? 'Examination Result'}</h1>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Link to="/analytics" className="btn btn-secondary btn-sm">Detailed Analytics</Link>
          <Link to="/tests" className="btn btn-primary btn-sm">More Tests</Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid-4">
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total Score</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>
            {result.total_score} <span style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>/ {result.max_marks}</span>
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Accuracy</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700 }}>{result.accuracy_percent}%</div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Attempt &amp; Negative Marks</div>
          <div style={{ fontSize: '0.92rem', marginTop: '0.35rem' }}>
            <span style={{ color: 'var(--status-success)', fontWeight: 600 }}>{result.correct_count} Correct</span> •{' '}
            <span style={{ color: 'var(--status-danger)', fontWeight: 600 }}>{result.incorrect_count} Wrong</span> •{' '}
            <span>{result.unattempted_count} Skipped</span>
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--status-danger)', marginTop: '0.25rem', fontWeight: 600 }}>
            Negative Marks:{' '}
            {(result.question_results ?? []).reduce(
              (acc, qr) => (qr.marks_awarded < 0 ? acc + qr.marks_awarded : acc),
              0
            )}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Time Spent</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatDuration(result.time_spent_seconds)}</div>
        </div>
      </div>

      {/* Subject-wise Breakdown */}
      <div className="card">
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.85rem' }}>Subject-wise Marks</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Score</th>
                <th>Correct</th>
                <th>Incorrect</th>
                <th>Unattempted</th>
                <th>Time Spent</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(result.subject_breakdown || {}).map(([subj, s]) => (
                <tr key={subj}>
                  <td><strong>{subj}</strong></td>
                  <td><strong>{s.score}</strong> / {s.max_marks}</td>
                  <td style={{ color: 'var(--status-success)' }}>{s.correct}</td>
                  <td style={{ color: 'var(--status-danger)' }}>{s.incorrect}</td>
                  <td>{s.unattempted}</td>
                  <td>{formatDuration(s.time_spent_seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Question-by-Question Review */}
      <div className="card">
        <div className="card-header">
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Question-wise Review</h2>
          <select
            className="form-select"
            style={{ width: 'auto' }}
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter review by subject"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {filteredReview.map((item) => {
            const qr = qResultMap.get(item.question_id);
            const status = qr?.status ?? 'unattempted';
            return (
              <div
                key={item.question_id}
                style={{
                  padding: '1rem',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.6rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <strong>Q{item.question_order}</strong>
                    <span className="badge badge-neutral">{item.subject_name}</span>
                    {status === 'correct' && (
                      <span className="badge badge-success"><CheckCircle2 size={12} /> Correct ({qr?.marks_awarded})</span>
                    )}
                    {status === 'incorrect' && (
                      <span className="badge badge-danger"><XCircle size={12} /> Incorrect ({qr?.marks_awarded})</span>
                    )}
                    {status === 'unattempted' && (
                      <span className="badge badge-neutral"><MinusCircle size={12} /> Unattempted (0)</span>
                    )}
                    {status === 'dropped' && (
                      <span className="badge badge-warning"><AlertTriangle size={12} /> Dropped ({qr?.marks_awarded})</span>
                    )}
                  </div>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Time: {formatDuration(item.time_spent_seconds)}
                  </span>
                </div>

                <div style={{ marginBottom: '0.75rem' }}>
                  <MathText text={item.statement_en} />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                  <div>
                    <strong>Your Answer: </strong>
                    {item.question_type === 'numerical'
                      ? item.numerical_response || 'Not answered'
                      : item.selected_options.length > 0
                      ? item.selected_options.join(', ')
                      : 'Not answered'}
                  </div>
                  <div>
                    <strong>Correct Answer: </strong>
                    <span style={{ color: 'var(--status-success)', fontWeight: 600 }}>
                      {item.question_type === 'numerical'
                        ? item.numerical_answer ?? 'N/A'
                        : item.correct_option_labels?.join(', ') || 'N/A'}
                    </span>
                  </div>
                </div>

                {item.explanation_en && (
                  <div style={{ marginTop: '0.5rem', padding: '0.65rem', backgroundColor: 'var(--bg-page)', borderRadius: 'var(--radius-sm)', fontSize: '0.88rem' }}>
                    <strong>Explanation: </strong>
                    <MathText text={item.explanation_en} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
