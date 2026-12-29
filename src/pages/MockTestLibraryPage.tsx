import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, FileCheck2, Play, RotateCcw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type { Attempt, Test, TestCategory } from '../types/database';

interface MockTestLibraryPageProps {
  defaultCategory?: TestCategory | 'all';
  pageTitle?: string;
}

export const MockTestLibraryPage: React.FC<MockTestLibraryPageProps> = ({
  defaultCategory = 'all',
  pageTitle = 'Mock Test Library',
}) => {
  const { user } = useAuth();
  const [tests, setTests] = useState<Test[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState<string>(defaultCategory);
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [sessionFilter, setSessionFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setCategoryFilter(defaultCategory);
  }, [defaultCategory]);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      return;
    }

    const load = async () => {
      setLoading(true);
      const { data: testData } = await client
        .from('tests')
        .select('*')
        .eq('is_published', true)
        .order('exam_year', { ascending: false })
        .order('created_at', { ascending: false });

      setTests((testData as Test[]) ?? []);

      if (user) {
        const { data: attemptData } = await client
          .from('attempts')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
        setAttempts((attemptData as Attempt[]) ?? []);
      }
      setLoading(false);
    };

    load();
  }, [user]);

  const years = Array.from(new Set(tests.map((t) => t.exam_year).filter(Boolean))) as number[];
  const sessions = Array.from(new Set(tests.map((t) => t.session).filter(Boolean)));

  const filtered = tests.filter((t) => {
    if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
    if (yearFilter !== 'all' && String(t.exam_year) !== yearFilter) return false;
    if (sessionFilter !== 'all' && t.session !== sessionFilter) return false;
    if (
      searchQuery.trim() &&
      !t.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const getTestAttemptInfo = (testId: string) => {
    const testAttempts = attempts.filter((a) => a.test_id === testId);
    const active = testAttempts.find((a) => a.status === 'in_progress');
    const completed = testAttempts.filter((a) => a.status !== 'in_progress');
    return { active, completedCount: completed.length, latestCompleted: completed[0] };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1>{pageTitle}</h1>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>
          Filter by examination year, session, shift, or test category.
        </p>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="grid-4">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="filter-search">Search</label>
            <input
              id="filter-search"
              type="text"
              className="form-input"
              placeholder="Search test title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="filter-cat">Category</label>
            <select
              id="filter-cat"
              className="form-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              <option value="full_mock">Full-Length Mock</option>
              <option value="pyq_paper">Previous Year Paper</option>
              <option value="subject_practice">Subject Test</option>
              <option value="chapter_practice">Chapter Test</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="filter-year">Exam Year</label>
            <select
              id="filter-year"
              className="form-select"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
            >
              <option value="all">All Years</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>{y}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="filter-session">Session</label>
            <select
              id="filter-session"
              className="form-select"
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
            >
              <option value="all">All Sessions</option>
              {sessions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Test Cards */}
      {loading ? (
        <div className="grid-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card">
              <div className="skeleton" style={{ height: '1.25rem', width: '70%', marginBottom: '0.75rem' }} />
              <div className="skeleton" style={{ height: '1rem', width: '50%' }} />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem' }}>
          <p style={{ marginBottom: 0 }}>
            No published tests match your current filters. Administrators can publish tests from the Admin Panel.
          </p>
        </div>
      ) : (
        <div className="grid-3">
          {filtered.map((test) => {
            const { active, completedCount, latestCompleted } = getTestAttemptInfo(test.id);
            const catColor =
              test.category === 'full_mock'
                ? 'var(--subj-physics)'
                : test.category === 'pyq_paper'
                  ? 'var(--subj-chemistry)'
                  : test.category === 'subject_practice'
                    ? 'var(--subj-maths)'
                    : 'var(--text-muted)';
            return (
              <div
                key={test.id}
                className="card card-interactive"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                  borderTop: `3px solid ${catColor}`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                    <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
                      {test.category.replace('_', ' ')}
                    </span>
                    {active ? (
                      <span className="badge badge-warning">In Progress</span>
                    ) : completedCount > 0 ? (
                      <span className="badge badge-success">Completed ({completedCount})</span>
                    ) : (
                      <span className="badge badge-neutral">Not Started</span>
                    )}
                  </div>
                  {test.exam_year && <span className="badge badge-neutral">{test.exam_year}</span>}
                </div>

                <h3 style={{ margin: 0 }}>{test.title}</h3>

                {(test.session || test.shift) && (
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    {[test.session, test.shift].filter(Boolean).join(' • ')}
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Clock size={14} /> {test.duration_minutes} mins
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <FileCheck2 size={14} /> {test.total_questions} Qs • {test.total_marks} Marks
                  </span>
                </div>

                <div style={{ marginTop: 'auto', paddingTop: '0.75rem', borderTop: '1px solid var(--border-subtle)', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {active ? (
                    <Link to={`/exam/attempt/${active.id}`} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                      <Play size={14} /> Resume Active Attempt
                    </Link>
                  ) : completedCount > 0 && !test.allow_retake ? (
                    <Link to={`/results/${latestCompleted.id}`} className="btn btn-secondary btn-sm" style={{ flex: 1 }}>
                      View Result
                    </Link>
                  ) : (
                    <Link to={`/exam/${test.id}/instructions`} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                      {completedCount > 0 ? <RotateCcw size={14} /> : <Play size={14} />}
                      <span>{completedCount > 0 ? 'Retake Test' : 'Start Test'}</span>
                    </Link>
                  )}
                  {latestCompleted && (
                    <Link to={`/results/${latestCompleted.id}`} className="btn btn-secondary btn-sm">
                      Last Result
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
