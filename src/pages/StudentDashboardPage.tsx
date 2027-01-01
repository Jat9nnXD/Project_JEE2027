import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, BookOpen, Layers, Bookmark, ArrowRight, TrendingUp, CalendarCheck, Clock, Flame } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { computeStreak, fetchUserActivityDates, type StreakSummary } from '../lib/streak';
import type { Result } from '../types/database';

interface ResultWithTest extends Result {
  tests?: { title: string; category: string } | null;
}

interface UpcomingMock {
  id: string;
  title: string;
  duration_minutes: number;
  total_marks: number;
  total_questions: number;
}

export const StudentDashboardPage: React.FC = () => {
  const { user, profile } = useAuth();
  const [results, setResults] = useState<ResultWithTest[]>([]);
  const [upcomingMock, setUpcomingMock] = useState<UpcomingMock | null>(null);
  const [plannerProgress, setPlannerProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [streak, setStreak] = useState<StreakSummary>(() => computeStreak([]));
  const [loading, setLoading] = useState(() => Boolean(supabase && user));

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchUserActivityDates(user.id).then((dates) => {
      if (!cancelled) {
        setStreak(computeStreak(dates));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    const client = supabase;
    if (!client || !user) return;

    const rafId = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(`easy_learns_planner_${user.id}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { tasks?: Array<{ completed?: boolean }> };
          const allTasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
          setPlannerProgress({
            done: allTasks.filter((t) => Boolean(t.completed)).length,
            total: allTasks.length,
          });
        }
      } catch {
        // Ignore storage errors
      }
    });

    Promise.all([
      client
        .from('results')
        .select('*, tests(title, category)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
      client
        .from('tests')
        .select('id, title, duration_minutes, total_marks, total_questions')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(1),
    ]).then(([resResp, testResp]) => {
      setResults((resResp.data as ResultWithTest[]) ?? []);
      const firstTest = (testResp.data as UpcomingMock[] | null)?.[0] ?? null;
      setUpcomingMock(firstTest);
      setLoading(false);
    });

    return () => cancelAnimationFrame(rafId);
  }, [user]);

  const totalTests = results.length;
  const bestScore = totalTests > 0 ? Math.max(...results.map((r) => Number(r.total_score))) : 0;
  const avgScore =
    totalTests > 0
      ? Math.round((results.reduce((s, r) => s + Number(r.total_score), 0) / totalTests) * 10) / 10
      : 0;
  const avgAccuracy =
    totalTests > 0
      ? Math.round(
          (results.reduce((s, r) => s + Number(r.accuracy_percent), 0) / totalTests) * 10
        ) / 10
      : 0;
  const totalQuestionsAttempted = results.reduce(
    (s, r) => s + r.correct_count + r.incorrect_count,
    0
  );

  // Subject aggregates for bar chart
  const subjectTotals: Record<string, { score: number; max: number }> = {};
  for (const r of results) {
    for (const [subj, data] of Object.entries(r.subject_breakdown || {})) {
      if (!subjectTotals[subj]) subjectTotals[subj] = { score: 0, max: 0 };
      subjectTotals[subj].score += Number(data.score || 0);
      subjectTotals[subj].max += Number(data.max_marks || 0);
    }
  }

  const chronological = [...results].reverse().slice(-10);

  const displayName =
    profile?.full_name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Aspirant';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'S';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Link to="/profile" aria-label="View profile" style={{ flexShrink: 0, textDecoration: 'none' }}>
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={displayName}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '1px solid var(--border-strong)',
                  display: 'block',
                }}
              />
            ) : (
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  backgroundColor: 'var(--accent-primary)',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                }}
              >
                {initials}
              </div>
            )}
          </Link>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 500 }}>Overview</h1>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginTop: '4px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              <span>{displayName}</span>
              <span>·</span>
              <span>{profile?.target_exam || `JEE Main ${profile?.target_year ?? 2027}`}</span>
              {profile?.target_percentile !== null && profile?.target_percentile !== undefined && (
                <>
                  <span>·</span>
                  <span>Target {profile.target_percentile}%ile</span>
                </>
              )}
              {profile?.student_id && (
                <span className="mono" style={{ fontSize: '0.76rem', padding: '2px 6px', borderRadius: 4, border: '1px solid var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                  {profile.student_id}
                </span>
              )}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Link to="/profile" className="btn btn-secondary">
            Profile
          </Link>
          <Link to="/tests" className="btn btn-primary">
            <span>Start mock test</span>
            <ArrowRight size={16} strokeWidth={1.5} />
          </Link>
        </div>
      </div>

      {/* Stats Grid (numbers only) */}
      {loading ? (
        <div className="grid-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card">
              <div className="skeleton" style={{ height: '14px', width: '55%', marginBottom: '12px' }} />
              <div className="skeleton" style={{ height: '28px', width: '35%' }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid-4">
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 400 }}>Tests attempted</div>
            <div className="tabular-nums" style={{ fontSize: '1.85rem', fontWeight: 500, lineHeight: 1.1, marginTop: '8px' }}>{totalTests}</div>
          </div>
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 400 }}>Best score</div>
            <div className="tabular-nums" style={{ fontSize: '1.85rem', fontWeight: 500, lineHeight: 1.1, marginTop: '8px' }}>
              {totalTests > 0 ? bestScore : '—'}
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 400 }}>Average score</div>
            <div className="tabular-nums" style={{ fontSize: '1.85rem', fontWeight: 500, lineHeight: 1.1, marginTop: '8px' }}>
              {totalTests > 0 ? avgScore : '—'}
            </div>
            {totalTests > 0 && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                {avgAccuracy}% accuracy
              </div>
            )}
          </div>
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 400 }}>Questions attempted</div>
            <div className="tabular-nums" style={{ fontSize: '1.85rem', fontWeight: 500, lineHeight: 1.1, marginTop: '8px' }}>
              {totalQuestionsAttempted}
            </div>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="card">
        <h2 style={{ fontSize: '1.05rem', marginBottom: '0.85rem' }}>Quick Actions</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <Link to="/tests" className="btn btn-secondary">
            <FileText size={16} /> Full-Length Mock Test
          </Link>
          <Link to="/pyqs" className="btn btn-secondary">
            <BookOpen size={16} /> Previous Year Papers
          </Link>
          <Link to="/practice/subject" className="btn btn-secondary">
            <Layers size={16} /> Subject Practice
          </Link>
          <Link to="/practice/chapter" className="btn btn-secondary">
            <Layers size={16} /> Chapter Practice
          </Link>
          <Link to="/bookmarks" className="btn btn-secondary">
            <Bookmark size={16} /> Bookmarked Questions
          </Link>
        </div>
      </div>

      {/* Upcoming Mock Test, Daily Study Progress & Study Streak */}
      <div className="grid-3">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <Clock size={17} style={{ color: 'var(--accent-primary)' }} />
              <h2 style={{ fontSize: '1.02rem', margin: 0 }}>Upcoming Mock Test</h2>
            </div>
            {upcomingMock ? (
              <>
                <div style={{ fontWeight: 600, fontSize: '0.96rem', marginTop: '0.35rem' }}>
                  {upcomingMock.title}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  {upcomingMock.total_questions} Questions &middot; {upcomingMock.total_marks} Marks &middot; {upcomingMock.duration_minutes} mins
                </div>
              </>
            ) : (
              <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', margin: '0.35rem 0 0' }}>
                Explore the Mock Test Library to pick your next JEE Main paper.
              </p>
            )}
          </div>
          <div>
            <Link
              to={upcomingMock ? `/exam/${upcomingMock.id}/instructions` : '/tests'}
              className="btn btn-primary btn-sm"
            >
              <span>{upcomingMock ? 'Quick Start Test' : 'Browse Mock Tests'}</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <CalendarCheck size={17} style={{ color: 'var(--accent-primary)' }} />
                <h2 style={{ fontSize: '1.02rem', margin: 0 }}>Daily Study Progress</h2>
              </div>
              <span className="badge badge-neutral">
                {plannerProgress.done} / {plannerProgress.total} tasks
              </span>
            </div>
            <div style={{ height: 8, borderRadius: 999, backgroundColor: 'var(--bg-muted)', overflow: 'hidden', marginTop: '0.75rem' }}>
              <div
                style={{
                  height: '100%',
                  width: `${plannerProgress.total > 0 ? Math.round((plannerProgress.done / plannerProgress.total) * 100) : 0}%`,
                  backgroundColor: 'var(--accent-primary)',
                }}
              />
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.5rem 0 0' }}>
              {plannerProgress.total > 0
                ? `${Math.round((plannerProgress.done / plannerProgress.total) * 100)}% of your study planner targets completed.`
                : 'No study targets added yet. Plan today’s Physics, Chemistry & Maths goals.'}
            </p>
          </div>
          <div>
            <Link to="/planner" className="btn btn-secondary btn-sm">
              Open Study Planner
            </Link>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Flame size={17} style={{ color: streak.currentStreak > 0 ? '#D97706' : 'var(--text-muted)' }} />
                <h2 style={{ fontSize: '1.02rem', margin: 0 }}>Study Streak</h2>
              </div>
              <span className="badge badge-neutral">Best: {streak.longestStreak}d</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', marginTop: '0.55rem' }}>
              <span className="tabular-nums" style={{ fontSize: '1.65rem', fontWeight: 600, lineHeight: 1.1 }}>
                {streak.currentStreak}
              </span>
              <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {streak.currentStreak === 1 ? 'day in a row' : 'days in a row'}
              </span>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                gap: '0.3rem',
                marginTop: '0.75rem',
              }}
              aria-label="Last 7 days study streak"
            >
              {streak.last7Days.map((day) => (
                <div
                  key={day.dateKey}
                  title={day.dateKey}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem' }}
                >
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 999,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: day.active ? '#F59E0B' : 'var(--bg-muted)',
                      border: day.active ? '1px solid #D97706' : '1px solid var(--border-subtle)',
                      color: day.active ? '#FFFFFF' : 'transparent',
                      boxShadow: day.isToday
                        ? '0 0 0 2px var(--bg-surface), 0 0 0 3.5px var(--accent-primary)'
                        : undefined,
                    }}
                  >
                    {day.active && <Flame size={11} />}
                  </span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{day.label}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {streak.activeToday
              ? `${streak.totalActiveDays} total active ${streak.totalActiveDays === 1 ? 'day' : 'days'} logged.`
              : 'Keep your streak going with a quick practice session today.'}
          </div>
        </div>
      </div>

      {/* Physics, Chemistry & Mathematics Progress Cards */}
      <div className="grid-3">
        {(
          [
            { subj: 'Physics', color: 'var(--subj-physics)', bg: 'var(--subj-physics-bg)' },
            { subj: 'Chemistry', color: 'var(--subj-chemistry)', bg: 'var(--subj-chemistry-bg)' },
            { subj: 'Mathematics', color: 'var(--subj-maths)', bg: 'var(--subj-maths-bg)' },
          ] as const
        ).map(({ subj, color, bg }) => {
          const entry = subjectTotals[subj];
          const pct = entry && entry.max > 0 ? Math.max(0, Math.round((entry.score / entry.max) * 100)) : 0;
          return (
            <div key={subj} className="card" style={{ borderTop: `3px solid ${color}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 600, margin: 0 }}>{subj}</h3>
                <span
                  className="mono tabular-nums"
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 500,
                    padding: '2px 8px',
                    borderRadius: 999,
                    backgroundColor: bg,
                    color,
                  }}
                >
                  {entry ? `${pct}%` : 'No data'}
                </span>
              </div>
              <div style={{ height: 8, borderRadius: 999, backgroundColor: 'var(--bg-muted)', overflow: 'hidden', marginBottom: '8px' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${pct}%`,
                    backgroundColor: color,
                    borderRadius: 999,
                    transition: 'width 280ms var(--ease-standard)',
                  }}
                />
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {entry ? `${entry.score} / ${entry.max} cumulative marks` : 'Attempt a test to track progress'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Performance Charts & Recent Activity */}
      {totalTests === 0 && !loading ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
          <TrendingUp size={32} color="var(--text-muted)" style={{ marginBottom: '0.75rem' }} />
          <h3 style={{ fontWeight: 500 }}>No examination attempts yet</h3>
          <p style={{ maxWidth: '480px', margin: '0 auto 1.25rem' }}>
            Complete your first mock test or previous-year paper to see score progression,
            subject-wise breakdowns, and accuracy trends.
          </p>
          <Link to="/tests" className="btn btn-primary">
            Browse mock tests
          </Link>
        </div>
      ) : (
        <>
          <div className="grid-2">
            {/* Score Progression SVG */}
            <div className="card">
              <div className="card-header">
                <h3 style={{ margin: 0 }}>Score Progression (Last 10)</h3>
              </div>
              {chronological.length > 0 && (
                <svg viewBox="0 0 360 150" style={{ width: '100%', height: '160px' }} role="img" aria-label="Score progression chart">
                  <line x1="30" y1="125" x2="345" y2="125" stroke="var(--border-strong)" strokeWidth="1" />
                  <line x1="30" y1="15" x2="30" y2="125" stroke="var(--border-strong)" strokeWidth="1" />
                  {(() => {
                    const maxM = Math.max(...chronological.map((c) => Number(c.max_marks) || 300), 100);
                    const stepX = chronological.length > 1 ? 300 / (chronological.length - 1) : 0;
                    const pts = chronological.map((c, idx) => {
                      const x = 35 + idx * stepX;
                      const ratio = Math.max(0, Math.min(1, Number(c.total_score) / maxM));
                      const y = 120 - ratio * 100;
                      return `${x},${y}`;
                    });
                    return (
                      <>
                        {pts.length > 1 && (
                          <polyline
                            fill="none"
                            stroke="var(--accent-primary)"
                            strokeWidth="2.5"
                            points={pts.join(' ')}
                          />
                        )}
                        {chronological.map((c, idx) => {
                          const x = 35 + idx * stepX;
                          const ratio = Math.max(0, Math.min(1, Number(c.total_score) / maxM));
                          const y = 120 - ratio * 100;
                          return (
                            <circle key={c.id} cx={x} cy={y} r="4" fill="var(--accent-primary)">
                              <title>{`${c.tests?.title || 'Test'}: ${c.total_score}/${c.max_marks}`}</title>
                            </circle>
                          );
                        })}
                      </>
                    );
                  })()}
                </svg>
              )}
            </div>

            {/* Subject-wise Performance */}
            <div className="card">
              <div className="card-header">
                <h3 style={{ margin: 0 }}>Subject-wise Performance</h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {Object.entries(subjectTotals).map(([subj, stats]) => {
                  const pct = stats.max > 0 ? Math.max(0, Math.round((stats.score / stats.max) * 100)) : 0;
                  return (
                    <div key={subj}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', marginBottom: '0.25rem' }}>
                        <strong>{subj}</strong>
                        <span>{stats.score} / {stats.max} ({pct}%)</span>
                      </div>
                      <div style={{ height: '10px', backgroundColor: 'var(--bg-muted)', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, backgroundColor: 'var(--accent-primary)' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="card">
            <div className="card-header">
              <h3 style={{ margin: 0 }}>Recent Activity</h3>
              <Link to="/history" style={{ fontSize: '0.85rem' }}>View all</Link>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Test Name</th>
                    <th>Date</th>
                    <th>Score</th>
                    <th>Accuracy</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {results.slice(0, 5).map((r) => (
                    <tr key={r.id}>
                      <td>{r.tests?.title ?? 'JEE CBT Test'}</td>
                      <td>{new Date(r.created_at).toLocaleDateString()}</td>
                      <td>
                        <strong>{r.total_score}</strong> / {r.max_marks}
                      </td>
                      <td>{r.accuracy_percent}%</td>
                      <td>
                        <Link to={`/results/${r.attempt_id}`} className="btn btn-secondary btn-sm">
                          View Result
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
