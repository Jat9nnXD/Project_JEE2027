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
  TrendingUp,
  Target,
  BookOpen,
  ArrowRight,
  BarChart3,
  Printer,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { MathText } from '../components/MathText';
import { QuestionTags } from '../components/QuestionTags';
import { estimatePercentile } from '../lib/percentile';
import type { AttemptReviewItem, PercentileBenchmark, Result } from '../types/database';
import styles from './ExamResultsPage.module.css';

type StatusFilter = 'all' | 'correct' | 'incorrect' | 'unattempted' | 'dropped';

interface TrendPoint {
  attempt_id: string;
  total_score: number;
  max_marks: number;
  accuracy_percent: number;
  created_at: string;
}

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m ${secs}s`;
}

export const ExamResultsPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [result, setResult] = useState<Result | null>(null);
  const [reviewItems, setReviewItems] = useState<AttemptReviewItem[]>([]);
  const [benchmarks, setBenchmarks] = useState<PercentileBenchmark[]>([]);
  const [trendPoints, setTrendPoints] = useState<TrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  useEffect(() => {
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
      const [{ data: resData }, { data: revData }, { data: benchData }, { data: histData }] =
        await Promise.all([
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
          client
            .from('results')
            .select('attempt_id, total_score, max_marks, accuracy_percent, created_at')
            .order('created_at', { ascending: false })
            .limit(8),
        ]);

      setResult((resData as Result) ?? null);
      setReviewItems((revData as AttemptReviewItem[]) ?? []);
      setBenchmarks((benchData as PercentileBenchmark[]) ?? []);
      setTrendPoints(((histData as TrendPoint[]) ?? []).slice().reverse());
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
    const map: Record<
      string,
      {
        subject: string;
        chapter: string;
        correct: number;
        incorrect: number;
        unattempted: number;
        timeSpent: number;
      }
    > = {};
    for (const item of reviewItems) {
      const chap = item.chapter_name || item.topic || 'General';
      const key = `${item.subject_name}::${chap}`;
      if (!map[key]) {
        map[key] = {
          subject: item.subject_name,
          chapter: chap,
          correct: 0,
          incorrect: 0,
          unattempted: 0,
          timeSpent: 0,
        };
      }
      const qr = qResultMap.get(item.question_id);
      const st = qr?.status ?? 'unattempted';
      map[key].timeSpent += qr?.time_spent_seconds ?? item.time_spent_seconds ?? 0;
      if (st === 'correct') map[key].correct += 1;
      else if (st === 'incorrect') map[key].incorrect += 1;
      else if (st === 'unattempted') map[key].unattempted += 1;
    }

    return Object.values(map)
      .map((c) => {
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
      })
      .sort((a, b) => {
        if (a.accuracy === null && b.accuracy === null) return b.unattempted - a.unattempted;
        if (a.accuracy === null) return 1;
        if (b.accuracy === null) return -1;
        return a.accuracy - b.accuracy;
      });
  }, [qResultMap, reviewItems]);

  const subjectEntries = useMemo(() => {
    if (!result?.subject_breakdown) return [];
    return Object.entries(result.subject_breakdown).map(([name, s]) => {
      const att = s.correct + s.incorrect;
      const accuracy = att > 0 ? Math.round((s.correct / att) * 100) : 0;
      const pctScore = s.max_marks > 0 ? Math.max(0, Math.round((s.score / s.max_marks) * 100)) : 0;
      return { name, ...s, attempted: att, accuracy, pctScore };
    });
  }, [result]);

  if (loading) {
    return (
      <div className={styles.report}>
        <div className="card">
          <div className="skeleton" style={{ height: '2rem', width: '48%', marginBottom: '0.75rem' }} />
          <div className="skeleton" style={{ height: '1rem', width: '28%' }} />
        </div>
        <div className={styles.heroGrid}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card">
              <div className="skeleton" style={{ height: '5rem', width: '100%' }} />
            </div>
          ))}
        </div>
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
  const totalScorePct =
    result.max_marks > 0
      ? Math.max(0, Math.min(100, Math.round((Number(result.total_score) / Number(result.max_marks)) * 100)))
      : 0;

  const pctCorrect = totalQuestions > 0 ? (result.correct_count / totalQuestions) * 100 : 0;
  const pctIncorrect = totalQuestions > 0 ? (result.incorrect_count / totalQuestions) * 100 : 0;
  const pctUnattempted = totalQuestions > 0 ? (result.unattempted_count / totalQuestions) * 100 : 0;
  const pctDropped = totalQuestions > 0 ? (result.dropped_count / totalQuestions) * 100 : 0;

  const totalSubjectTime = subjectEntries.reduce((sum, s) => sum + s.time_spent_seconds, 0);

  const chapterCounts = {
    strong: chapterAnalysis.filter((c) => c.label === 'Strong').length,
    moderate: chapterAnalysis.filter((c) => c.label === 'Moderate').length,
    weak: chapterAnalysis.filter((c) => c.label === 'Needs Improvement').length,
    unattempted: chapterAnalysis.filter((c) => c.label === 'Not Attempted').length,
  };

  const subjects = Array.from(new Set(reviewItems.map((i) => i.subject_name)));
  const subjectFiltered =
    subjectFilter === 'all'
      ? reviewItems
      : reviewItems.filter((i) => i.subject_name === subjectFilter);

  const statusCounts: Record<StatusFilter, number> = {
    all: subjectFiltered.length,
    correct: subjectFiltered.filter((i) => (qResultMap.get(i.question_id)?.status ?? 'unattempted') === 'correct').length,
    incorrect: subjectFiltered.filter((i) => (qResultMap.get(i.question_id)?.status ?? 'unattempted') === 'incorrect').length,
    unattempted: subjectFiltered.filter((i) => (qResultMap.get(i.question_id)?.status ?? 'unattempted') === 'unattempted').length,
    dropped: subjectFiltered.filter((i) => (qResultMap.get(i.question_id)?.status ?? 'unattempted') === 'dropped').length,
  };

  const filteredReview =
    statusFilter === 'all'
      ? subjectFiltered
      : subjectFiltered.filter(
          (i) => (qResultMap.get(i.question_id)?.status ?? 'unattempted') === statusFilter
        );

  // Actionable Next Steps computed strictly from real data
  const weakChapters = chapterAnalysis.filter((c) => c.label === 'Needs Improvement').slice(0, 3);
  const nextSteps: Array<{
    key: string;
    title: string;
    desc: string;
    actionLabel: string;
    to?: string;
    onClick?: () => void;
    icon: React.ReactNode;
  }> = [];

  if (attemptedCount === 0) {
    nextSteps.push({
      key: 'start-attempt',
      title: 'No questions were answered',
      desc: 'Unattempted questions award 0 marks with no penalty. Try attempting a focused practice set or retake this paper when ready.',
      actionLabel: 'Start Chapter Practice',
      to: '/practice/chapter',
      icon: <BookOpen size={16} />,
    });
  } else if (result.incorrect_count > 0) {
    nextSteps.push({
      key: 'review-mistakes',
      title: `Review ${result.incorrect_count} incorrect answer${result.incorrect_count === 1 ? '' : 's'}`,
      desc: `You lost ${Math.abs(negativeMarks)} marks to negative marking. Checking solutions now prevents repeating the same errors.`,
      actionLabel: 'Filter Incorrect Questions',
      onClick: () => {
        setStatusFilter('incorrect');
        document.getElementById('question-review')?.scrollIntoView({ behavior: 'smooth' });
      },
      icon: <XCircle size={16} />,
    });
  }

  if (weakChapters.length > 0) {
    nextSteps.push({
      key: 'weak-chapters',
      title: 'Revise low-accuracy chapters',
      desc: `Focus first on: ${weakChapters.map((c) => c.chapter).join(', ')}.`,
      actionLabel: 'Open Chapter Practice',
      to: '/practice/chapter',
      icon: <Target size={16} />,
    });
  }

  if (attemptedCount > 0 && avgTimePerAttempted > 150) {
    nextSteps.push({
      key: 'pacing',
      title: 'Tighten average solving pace',
      desc: `You averaged ${avgTimePerAttempted}s per attempted question. Aim closer to 120–140s to leave review buffer in a 3-hour paper.`,
      actionLabel: 'View Full Analytics',
      to: '/analytics',
      icon: <Clock size={16} />,
    });
  }

  nextSteps.push({
    key: 'next-mock',
    title: 'Continue building consistency',
    desc: 'Track score progression across attempts or jump into another mock test to strengthen exam stamina.',
    actionLabel: 'Browse Mock Tests',
    to: '/tests',
    icon: <TrendingUp size={16} />,
  });

  // Pure SVG Score Trend geometry
  const trendMin = trendPoints.length > 0 ? Math.min(0, ...trendPoints.map((p) => Number(p.total_score))) : 0;
  const trendMax =
    trendPoints.length > 0
      ? Math.max(100, ...trendPoints.map((p) => Number(p.total_score)), ...trendPoints.map((p) => Number(p.max_marks) * 0.4))
      : 100;
  const trendSpan = Math.max(1, trendMax - trendMin);

  return (
    <div className={styles.report}>
      {/* Header & Quick Actions */}
      <div className={styles.header}>
        <div>
          <div className={styles.headerMeta}>
            <span className="badge badge-success">Server-Evaluated Result</span>
            {result.test?.exam_year && (
              <span className="badge badge-neutral">JEE Main {result.test.exam_year}</span>
            )}
          </div>
          <h1 style={{ margin: 0 }}>{result.test?.title ?? 'Examination Result'}</h1>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn btn-secondary btn-sm"
            title="Print or save this report as PDF"
          >
            <Printer size={14} /> PDF Report
          </button>
          <a
            href="#question-review"
            onClick={() => {
              setSubjectFilter('all');
              setStatusFilter('all');
            }}
            className="btn btn-secondary btn-sm"
          >
            <Eye size={14} /> Review Questions
          </a>
          <Link to="/analytics" className="btn btn-secondary btn-sm">
            <BarChart3 size={14} /> Analytics
          </Link>
          <Link to={`/exam/${result.test_id}/instructions`} className="btn btn-primary btn-sm">
            <RotateCcw size={14} /> Retake Test
          </Link>
        </div>
      </div>

      {/* A. Performance Overview Hero Row */}
      <div className={styles.heroGrid}>
        <div className={`${styles.statCard} ${styles.statCardPrimary}`}>
          <div className={styles.statLabel}>Total Score</div>
          <div className={`tabular-nums ${styles.statValue}`}>
            {result.total_score}{' '}
            <span className={styles.statDenominator}>/ {result.max_marks}</span>
          </div>
          <div>
            <div className={styles.scoreBarTrack}>
              <div className={styles.scoreBarFill} style={{ width: `${totalScorePct}%` }} />
            </div>
            <div className={styles.statSub} style={{ marginTop: '0.4rem' }}>
              {negativeMarks < 0 ? `Negative marks: ${negativeMarks}` : 'No negative marks incurred'}
            </div>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statLabel}>
            <Award size={14} /> Estimated Percentile
          </div>
          {percentileInfo?.available ? (
            <>
              <div className={`tabular-nums ${styles.statValue}`}>
                {percentileInfo.estimatedPercentilePoint}%
              </div>
              <div className={styles.statSub}>
                Range {percentileInfo.estimatedPercentileMin}%–{percentileInfo.estimatedPercentileMax}% (estimated)
              </div>
            </>
          ) : (
            <div className={styles.statSub} style={{ fontWeight: 500 }}>
              Insufficient reference data for a reliable estimate
            </div>
          )}
        </div>

        <div className={styles.statCard}>
          <div className={styles.statLabel}>Expected AIR Range</div>
          {percentileInfo?.available && percentileInfo.expectedRankMin && percentileInfo.expectedRankMax ? (
            <>
              <div className={`tabular-nums ${styles.statValue}`} style={{ fontSize: '1.35rem' }}>
                {percentileInfo.expectedRankMin.toLocaleString()} –{' '}
                {percentileInfo.expectedRankMax.toLocaleString()}
              </div>
              <div className={styles.statSub}>Based on 14L candidate reference</div>
            </>
          ) : (
            <div className={styles.statSub} style={{ fontWeight: 500 }}>
              Insufficient data for rank estimate
            </div>
          )}
        </div>

        <div className={styles.statCard}>
          <div className={styles.statLabel}>
            <Clock size={14} /> Accuracy &amp; Time
          </div>
          <div className={`tabular-nums ${styles.statValue}`}>{result.accuracy_percent}%</div>
          <div className={styles.statSub}>
            {formatDuration(result.time_spent_seconds)} total • {avgTimePerAttempted}s / attempted Q
          </div>
        </div>
      </div>

      {/* B. Estimated Percentile Disclaimer */}
      {percentileInfo && (
        <div className={styles.estimateNote}>
          <Info size={16} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--text-muted)' }} />
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>How Percentile is Estimated:</strong>{' '}
            {percentileInfo.explanation}
          </div>
        </div>
      )}

      {/* C. Performance Charts */}
      <div className="grid-2">
        {/* Attempt Breakdown + Time Split */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          <div>
            <h2 className={styles.sectionTitle}>Attempt Breakdown</h2>
            <p className={styles.sectionSub}>
              {attemptedCount} of {totalQuestions} questions attempted
            </p>
          </div>
          <div
            className={styles.stackedTrack}
            role="img"
            aria-label={`Correct ${result.correct_count}, Incorrect ${result.incorrect_count}, Unattempted ${result.unattempted_count}`}
          >
            {pctCorrect > 0 && (
              <div style={{ width: `${pctCorrect}%`, backgroundColor: 'var(--cbt-answered-bg)' }} />
            )}
            {pctIncorrect > 0 && (
              <div style={{ width: `${pctIncorrect}%`, backgroundColor: 'var(--cbt-not-answered-bg)' }} />
            )}
            {pctDropped > 0 && (
              <div style={{ width: `${pctDropped}%`, backgroundColor: 'var(--status-warning)' }} />
            )}
            {pctUnattempted > 0 && (
              <div style={{ width: `${pctUnattempted}%`, backgroundColor: 'var(--border-strong)' }} />
            )}
          </div>
          <div className={styles.legendRow}>
            <span className={styles.legendItem}>
              <span className={styles.legendDot} style={{ backgroundColor: 'var(--cbt-answered-bg)' }} />
              <strong className="tabular-nums">{result.correct_count}</strong> Correct
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendDot} style={{ backgroundColor: 'var(--cbt-not-answered-bg)' }} />
              <strong className="tabular-nums">{result.incorrect_count}</strong> Incorrect
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendDot} style={{ backgroundColor: 'var(--border-strong)' }} />
              <strong className="tabular-nums">{result.unattempted_count}</strong> Unattempted
            </span>
            {result.dropped_count > 0 && (
              <span className={styles.legendItem}>
                <span className={styles.legendDot} style={{ backgroundColor: 'var(--status-warning)' }} />
                <strong className="tabular-nums">{result.dropped_count}</strong> Dropped
              </span>
            )}
          </div>

          {subjectEntries.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border-subtle)' }}>
              <div className={styles.sectionSub} style={{ margin: 0, fontWeight: 500, color: 'var(--text-secondary)' }}>
                Time Distribution by Subject
              </div>
              {subjectEntries.map((s) => {
                const share =
                  totalSubjectTime > 0 ? Math.round((s.time_spent_seconds / totalSubjectTime) * 100) : 0;
                return (
                  <div key={s.name} className={styles.barRow}>
                    <div className={styles.barMeta}>
                      <span>{s.name}</span>
                      <span className="tabular-nums" style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                        {formatDuration(s.time_spent_seconds)} ({share}%)
                      </span>
                    </div>
                    <div className={styles.barTrack}>
                      <div
                        className={styles.barFill}
                        style={{ width: `${share}%`, backgroundColor: 'var(--accent-primary)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Score Trend across real attempts */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div>
            <h2 className={styles.sectionTitle}>Score Trend</h2>
            <p className={styles.sectionSub}>
              {trendPoints.length > 1
                ? `Last ${trendPoints.length} completed attempts (current highlighted)`
                : 'Complete more mock tests to build your score progression chart'}
            </p>
          </div>
          {trendPoints.length >= 2 ? (
            <svg viewBox="0 0 360 155" className={styles.trendChart} role="img" aria-label="Score progression across attempts">
              {[0, 0.5, 1].map((t) => {
                const y = 18 + (1 - t) * 108;
                const val = Math.round(trendMin + t * trendSpan);
                return (
                  <g key={t}>
                    <line
                      x1="34"
                      x2="346"
                      y1={y}
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray={t === 0 ? undefined : '3 3'}
                    />
                    <text x="28" y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                      {val}
                    </text>
                  </g>
                );
              })}
              {(() => {
                const coords = trendPoints.map((pt, idx) => {
                  const x =
                    trendPoints.length === 1
                      ? 190
                      : 46 + (idx / (trendPoints.length - 1)) * 288;
                  const y = 126 - ((Number(pt.total_score) - trendMin) / trendSpan) * 108;
                  return { x, y, pt };
                });
                const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
                return (
                  <>
                    <polyline
                      fill="none"
                      stroke="var(--text-muted)"
                      strokeWidth="2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={polyline}
                    />
                    {coords.map(({ x, y, pt }, idx) => {
                      const isCurrent = pt.attempt_id === attemptId;
                      return (
                        <g key={pt.attempt_id}>
                          <circle
                            cx={x}
                            cy={y}
                            r={isCurrent ? 5.5 : 3.5}
                            fill={isCurrent ? 'var(--accent-primary)' : 'var(--bg-surface-elevated)'}
                            stroke={isCurrent ? 'var(--accent-primary)' : 'var(--text-secondary)'}
                            strokeWidth="2"
                          />
                          <text
                            x={x}
                            y={144}
                            textAnchor="middle"
                            fontSize="9.5"
                            fill={isCurrent ? 'var(--text-primary)' : 'var(--text-muted)'}
                            fontWeight={isCurrent ? 700 : 400}
                          >
                            #{idx + 1}
                          </text>
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>
          ) : (
            <div className={styles.emptyState} style={{ marginTop: '0.5rem' }}>
              Your score progression will appear here after your second completed test.
            </div>
          )}
        </div>
      </div>

      {/* D. Subject Performance */}
      <div className="card">
        <div style={{ marginBottom: '1rem' }}>
          <h2 className={styles.sectionTitle}>Subject-wise Performance</h2>
          <p className={styles.sectionSub}>Score, accuracy, and time split across each subject</p>
        </div>

        {subjectEntries.length > 0 && (
          <div className={styles.subjectGrid}>
            {subjectEntries.map((s) => (
              <div key={s.name} className={styles.subjectCard}>
                <div className={styles.subjectCardTop}>
                  <strong style={{ fontSize: '0.96rem' }}>{s.name}</strong>
                  <span className="tabular-nums" style={{ fontWeight: 600 }}>
                    {s.score}
                    <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: '0.82rem' }}>
                      {' '}
                      / {s.max_marks}
                    </span>
                  </span>
                </div>
                <div className={styles.barTrack}>
                  <div
                    className={styles.barFill}
                    style={{
                      width: `${s.pctScore}%`,
                      backgroundColor:
                        s.attempted === 0
                          ? 'var(--border-strong)'
                          : s.accuracy >= 70
                          ? 'var(--status-success)'
                          : s.accuracy >= 45
                          ? 'var(--status-warning)'
                          : 'var(--status-danger)',
                    }}
                  />
                </div>
                <div className={styles.subjectStats}>
                  <span>
                    Accuracy: <strong>{s.attempted > 0 ? `${s.accuracy}%` : '—'}</strong>
                  </span>
                  <span>{formatDuration(s.time_spent_seconds)}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Score</th>
                <th>Correct</th>
                <th>Incorrect</th>
                <th>Unattempted</th>
                <th>Accuracy</th>
                <th>Time Spent</th>
              </tr>
            </thead>
            <tbody>
              {subjectEntries.map((s) => (
                <tr key={s.name}>
                  <td><strong>{s.name}</strong></td>
                  <td className="tabular-nums"><strong>{s.score}</strong> / {s.max_marks}</td>
                  <td className="tabular-nums" style={{ color: 'var(--status-success)', fontWeight: 600 }}>{s.correct}</td>
                  <td className="tabular-nums" style={{ color: 'var(--status-danger)', fontWeight: 600 }}>{s.incorrect}</td>
                  <td className="tabular-nums">{s.unattempted}</td>
                  <td className="tabular-nums">{s.attempted > 0 ? `${s.accuracy}%` : '—'}</td>
                  <td className="tabular-nums">{formatDuration(s.time_spent_seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* E. Chapter-wise Analysis */}
      {chapterAnalysis.length > 0 && (
        <div className="card">
          <div style={{ marginBottom: '0.85rem' }}>
            <h2 className={styles.sectionTitle}>Chapter-wise Strengths &amp; Weaknesses</h2>
            <p className={styles.sectionSub}>Sorted with attempted chapters needing attention first</p>
          </div>

          <div className={styles.chapterSummaryPills}>
            <span className="badge badge-success">{chapterCounts.strong} Strong</span>
            <span className="badge badge-warning">{chapterCounts.moderate} Moderate</span>
            <span className="badge badge-danger">{chapterCounts.weak} Needs Improvement</span>
            <span className="badge badge-neutral">{chapterCounts.unattempted} Not Attempted</span>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Chapter</th>
                  <th>Correct / Attempted</th>
                  <th>Accuracy</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {chapterAnalysis.map((c) => (
                  <tr key={`${c.subject}-${c.chapter}`}>
                    <td>{c.subject}</td>
                    <td><strong>{c.chapter}</strong></td>
                    <td className="tabular-nums">{c.correct} / {c.attempted}</td>
                    <td>
                      {c.accuracy !== null ? (
                        <div className={styles.chapterBarWrap}>
                          <div className={styles.chapterBarTrack}>
                            <div
                              className={styles.barFill}
                              style={{
                                width: `${c.accuracy}%`,
                                backgroundColor:
                                  c.accuracy >= 75
                                    ? 'var(--status-success)'
                                    : c.accuracy >= 50
                                    ? 'var(--status-warning)'
                                    : 'var(--status-danger)',
                              }}
                            />
                          </div>
                          <span className="tabular-nums" style={{ fontSize: '0.82rem', minWidth: '34px' }}>
                            {c.accuracy}%
                          </span>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>—</span>
                      )}
                    </td>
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

      {/* G. Actionable Next Steps */}
      <div className="card">
        <div style={{ marginBottom: '0.9rem' }}>
          <h2 className={styles.sectionTitle}>Recommended Next Steps</h2>
          <p className={styles.sectionSub}>Based directly on your performance in this test</p>
        </div>
        <div className={styles.nextStepsGrid}>
          {nextSteps.map((step) => (
            <div key={step.key} className={styles.nextStepCard}>
              <div className={styles.nextStepTitle}>
                <span style={{ color: 'var(--text-secondary)', display: 'inline-flex' }}>{step.icon}</span>
                {step.title}
              </div>
              <p className={styles.nextStepDesc}>{step.desc}</p>
              {step.to ? (
                <Link to={step.to} className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}>
                  {step.actionLabel} <ArrowRight size={13} />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={step.onClick}
                  className="btn btn-secondary btn-sm"
                  style={{ alignSelf: 'flex-start' }}
                >
                  {step.actionLabel} <ArrowRight size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* F. Question-wise Review with Status + Subject Filters */}
      <div id="question-review" className="card">
        <div className={styles.reviewControls}>
          <div>
            <h2 className={styles.sectionTitle}>Question-wise Review</h2>
            <p className={styles.sectionSub}>
              Showing {filteredReview.length} of {subjectFiltered.length} questions
            </p>
          </div>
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

        <div className={styles.statusTabs} role="tablist" aria-label="Filter questions by result status" style={{ marginBottom: '1rem' }}>
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'correct', label: 'Correct' },
              { id: 'incorrect', label: 'Incorrect' },
              { id: 'unattempted', label: 'Unattempted' },
              ...(statusCounts.dropped > 0 ? [{ id: 'dropped' as const, label: 'Dropped' }] : []),
            ] as Array<{ id: StatusFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`${styles.statusTab} ${statusFilter === tab.id ? styles.statusTabActive : ''}`}
            >
              {tab.label}
              <span className="tabular-nums" style={{ opacity: 0.8 }}>({statusCounts[tab.id]})</span>
            </button>
          ))}
        </div>

        {filteredReview.length === 0 ? (
          <div className={styles.emptyState}>
            No questions match this filter. Try switching to another status or subject above.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {filteredReview.map((item) => {
              const qr = qResultMap.get(item.question_id);
              const status = qr?.status ?? 'unattempted';
              return (
                <div key={item.question_id} className={styles.reviewCard}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <strong>Q{item.question_order}</strong>
                      {status === 'correct' && (
                        <span className="badge badge-success">
                          <CheckCircle2 size={12} /> Correct (+{qr?.marks_awarded})
                        </span>
                      )}
                      {status === 'incorrect' && (
                        <span className="badge badge-danger">
                          <XCircle size={12} /> Incorrect ({qr?.marks_awarded})
                        </span>
                      )}
                      {status === 'unattempted' && (
                        <span className="badge badge-neutral">
                          <MinusCircle size={12} /> Unattempted (0)
                        </span>
                      )}
                      {status === 'dropped' && (
                        <span className="badge badge-warning">
                          <AlertTriangle size={12} /> Dropped ({qr?.marks_awarded})
                        </span>
                      )}
                    </div>
                    <span className="tabular-nums" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Time: {formatDuration(item.time_spent_seconds)}
                    </span>
                  </div>

                  <QuestionTags
                    subjectName={item.subject_name}
                    chapterName={item.chapter_name}
                    topic={item.topic}
                    difficulty={item.difficulty}
                    questionType={item.question_type}
                  />

                  <div>
                    <MathText text={item.statement_en} />
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', fontSize: '0.88rem' }}>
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
                    <div
                      style={{
                        padding: '0.7rem 0.85rem',
                        backgroundColor: 'var(--bg-page)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.86rem',
                      }}
                    >
                      <strong>Explanation: </strong>
                      <MathText text={item.explanation_en} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
