import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  MinusCircle,
  AlertTriangle,
  RotateCcw,
  Eye,
  Clock,
  Award,
  Info,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { MathText } from '../components/MathText';
import { QuestionTags } from '../components/QuestionTags';
import { estimatePercentile } from '../lib/percentile';
import type { AttemptReviewItem, PercentileBenchmark, Result } from '../types/database';

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export const ExamResultsPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [result, setResult] = useState<Result | null>(null);
  const [reviewItems, setReviewItems] = useState<AttemptReviewItem[]>([]);
  const [benchmarks, setBenchmarks] = useState<PercentileBenchmark[]>([]);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  useEffect(() => {
    // Ensure fullscreen from the CBT exam is always exited on results view
    if (
      typeof document !== 'undefined' &&
      document.fullscreenElement &&
      typeof document.exitFullscreen === 'function'
    ) {
      document.exitFullscreen().catch(() => {});
    }

    const client = supabase;
    if (!client || !attemptId) {
      setLoading(false);
      return;
    }

    const load = async () => {
      setLoading(true);
      const [{ data: resData }, { data: revData }, { data: benchData }] = await Promise.all([
        client
          .from('results')
          .select('*, test:tests(title, category, exam_year, session, shift)')
          .eq('attempt_id', attemptId)
          .single(),
        client.rpc('get_attempt_review', { p_attempt_id: attemptId }),
        client
          .from('percentile_benchmarks')
          .select('*')
          .eq('is_active', true)
          .order('min_score', { ascending: false }),
      ]);

      setResult((resData as Result) ?? null);
      setReviewItems((revData as AttemptReviewItem[]) ?? []);
      setBenchmarks((benchData as PercentileBenchmark[]) ?? []);
      setLoading(false);
    };

    load();
  }, [attemptId]);

  const qResultMap = useMemo(
    () => new Map((result?.question_results ?? []).map((qr) => [qr.question_id, qr])),
    [result]
  );

  const percentileInfo = useMemo(() => {
    if (!result) return null;
    return estimatePercentile(
      Number(result.total_score),
      Number(result.max_marks),
      benchmarks,
      result.test?.shift
    );
  }, [benchmarks, result]);

  const chapterAnalysis = useMemo(() => {
    const map: Record<string, { subject: string; chapter: string; correct: number; incorrect: number; unattempted: number }> = {};
    for (const item of reviewItems) {
      const chap = item.chapter_name || item.topic || 'General';
      const key = `${item.subject_name}::${chap}`;
      if (!map[key]) {
        map[key] = { subject: item.subject_name, chapter: chap, correct: 0, incorrect: 0, unattempted: 0 };
      }
      const st = qResultMap.get(item.question_id)?.status ?? 'unattempted';
      if (st === 'correct') map[key].correct += 1;
      else if (st === 'incorrect') map[key].incorrect += 1;
      else if (st === 'unattempted') map[key].unattempted += 1;
    }
    return Object.values(map).map((c) => {
      const att = c.correct + c.incorrect;
      const acc = att > 0 ? Math.round((c.correct / att) * 100) : null;
      const label =
        acc === null
          ? 'Not Attempted'
          : acc >= 75
          ? 'Strong'
          : acc >= 50
          ? 'Moderate'
          : 'Needs Improvement';
      return { ...c, attempted: att, accuracy: acc, label };
    });
  }, [qResultMap, reviewItems]);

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

  const totalQuestions =
    result.correct_count + result.incorrect_count + result.unattempted_count + result.dropped_count;
  const attemptedCount = result.correct_count + result.incorrect_count;
  const negativeMarks = (result.question_results ?? []).reduce(
    (acc, qr) => (qr.marks_awarded < 0 ? acc + qr.marks_awarded : acc),
    0
  );
  const avgTimePerAttempted =
    attemptedCount > 0 ? Math.round(result.time_spent_seconds / attemptedCount) : 0;

  const pctCorrect = totalQuestions > 0 ? (result.correct_count / totalQuestions) * 100 : 0;
  const pctIncorrect = totalQuestions > 0 ? (result.incorrect_count / totalQuestions) * 100 : 0;
  const pctUnattempted =
    totalQuestions > 0 ? (result.unattempted_count / totalQuestions) * 100 : 0;

  const subjects = Array.from(new Set(reviewItems.map((i) => i.subject_name)));
  const filteredReview =
    subjectFilter === 'all'
      ? reviewItems
      : reviewItems.filter((i) => i.subject_name === subjectFilter);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header & Quick Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <span className="badge badge-success" style={{ marginBottom: '0.35rem' }}>
            Server-Evaluated Result
          </span>
          <h1 style={{ margin: 0 }}>{result.test?.title ?? 'Examination Result'}</h1>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <a
            href="#question-review"
            onClick={() => setSubjectFilter('all')}
            className="btn btn-secondary btn-sm"
          >
            <Eye size={14} /> Review All Questions
          </a>
          <Link to={`/exam/${result.test_id}/instructions`} className="btn btn-primary btn-sm">
            <RotateCcw size={14} /> Retake Test
          </Link>
        </div>
      </div>

      {/* Top Hero Row: Large Score + Estimated Percentile + Expected Rank + Accuracy */}
      <div className="grid-4">
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>Raw Score</div>
          <div className="tabular-nums" style={{ fontSize: '2rem', fontWeight: 700, marginTop: '0.2rem' }}>
            {result.total_score}{' '}
            <span style={{ fontSize: '1rem', color: 'var(--text-muted)', fontWeight: 500 }}>
              / {result.max_marks}
            </span>
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--status-danger)', marginTop: '0.25rem', fontWeight: 600 }}>
            Negative Marks: {negativeMarks}
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Award size={14} /> Estimated Percentile
          </div>
          {percentileInfo?.available ? (
            <>
              <div className="tabular-nums" style={{ fontSize: '1.85rem', fontWeight: 700, marginTop: '0.2rem', color: 'var(--accent-primary)' }}>
                {percentileInfo.estimatedPercentilePoint}%
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Range: {percentileInfo.estimatedPercentileMin}% – {percentileInfo.estimatedPercentileMax}% (Not official NTA)
              </div>
            </>
          ) : (
            <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: '0.4rem', color: 'var(--text-secondary)' }}>
              Insufficient data for a reliable estimate
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>Expected AIR Range</div>
          {percentileInfo?.available && percentileInfo.expectedRankMin && percentileInfo.expectedRankMax ? (
            <>
              <div className="tabular-nums" style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>
                {percentileInfo.expectedRankMin.toLocaleString()} – {percentileInfo.expectedRankMax.toLocaleString()}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Estimated rank band (14L reference)
              </div>
            </>
          ) : (
            <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: '0.4rem', color: 'var(--text-secondary)' }}>
              Insufficient data for rank estimate
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Clock size={14} /> Accuracy &amp; Time
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.2rem' }}>
            {result.accuracy_percent}%
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Total: {formatDuration(result.time_spent_seconds)} • Avg: {avgTimePerAttempted}s/Q
          </div>
        </div>
      </div>

      {/* Percentile Calculation Explanation */}
      {percentileInfo && (
        <div className="alert alert-info">
          <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '0.86rem' }}>
            <strong>How Percentile is Estimated:</strong> {percentileInfo.explanation}
          </div>
        </div>
      )}

      {/* Attempt Chart & Time Management */}
      <div className="grid-2">
        <div className="card">
          <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>
            Correct / Incorrect / Unattempted Breakdown
          </h2>
          <div
            style={{
              height: '22px',
              width: '100%',
              borderRadius: '6px',
              overflow: 'hidden',
              display: 'flex',
              backgroundColor: 'var(--bg-muted)',
              marginBottom: '0.85rem',
            }}
            role="img"
            aria-label={`Correct ${result.correct_count}, Incorrect ${result.incorrect_count}, Unattempted ${result.unattempted_count}`}
          >
            <div style={{ width: `${pctCorrect}%`, backgroundColor: 'var(--cbt-answered-bg)' }} />
            <div style={{ width: `${pctIncorrect}%`, backgroundColor: 'var(--cbt-not-answered-bg)' }} />
            <div style={{ width: `${pctUnattempted}%`, backgroundColor: 'var(--border-strong)' }} />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', fontSize: '0.88rem' }}>
            <span>
              <strong style={{ color: 'var(--status-success)' }}>{result.correct_count}</strong> Correct
            </span>
            <span>
              <strong style={{ color: 'var(--status-danger)' }}>{result.incorrect_count}</strong> Incorrect
            </span>
            <span>
              <strong>{result.unattempted_count}</strong> Unattempted
            </span>
            <span>
              <strong>{attemptedCount}</strong> / {totalQuestions} Attempted
            </span>
          </div>
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>Time Management Analysis</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.9rem' }}>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Total Time Spent</div>
              <strong className="tabular-nums">{formatDuration(result.time_spent_seconds)}</strong>
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Avg Time / Attempted Q</div>
              <strong className="tabular-nums">{avgTimePerAttempted}s</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Subject-wise Breakdown */}
      <div className="card">
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.85rem' }}>Subject-wise Performance</h2>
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

      {/* Chapter-wise Strengths and Weaknesses */}
      {chapterAnalysis.length > 0 && (
        <div className="card">
          <h2 style={{ fontSize: '1.1rem', marginBottom: '0.85rem' }}>
            Chapter-wise Strengths &amp; Weaknesses
          </h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Chapter</th>
                  <th>Correct / Attempted</th>
                  <th>Accuracy</th>
                  <th>Classification</th>
                </tr>
              </thead>
              <tbody>
                {chapterAnalysis.map((c) => (
                  <tr key={`${c.subject}-${c.chapter}`}>
                    <td>{c.subject}</td>
                    <td><strong>{c.chapter}</strong></td>
                    <td>{c.correct} / {c.attempted}</td>
                    <td>{c.accuracy !== null ? `${c.accuracy}%` : '—'}</td>
                    <td>
                      <span
                        className={`badge ${
                          c.label === 'Strong'
                            ? 'badge-success'
                            : c.label === 'Moderate'
                            ? 'badge-warning'
                            : c.label === 'Needs Improvement'
                            ? 'badge-danger'
                            : 'badge-neutral'
                        }`}
                      >
                        {c.label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Question-by-Question Review with Mandatory Tags */}
      <div id="question-review" className="card">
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
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <strong>Q{item.question_order}</strong>
                    {status === 'correct' && (
                      <span className="badge badge-success"><CheckCircle2 size={12} /> Correct (+{qr?.marks_awarded})</span>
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

                {/* Mandatory Question Tags */}
                <div style={{ marginBottom: '0.75rem' }}>
                  <QuestionTags
                    subjectName={item.subject_name}
                    chapterName={item.chapter_name}
                    topic={item.topic}
                    difficulty={item.difficulty}
                    questionType={item.question_type}
                  />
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
