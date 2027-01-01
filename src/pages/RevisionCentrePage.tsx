import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, Clock, Flag, Play, RotateCcw, Trash2, XCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MathText } from '../components/MathText';
import { QuestionTags } from '../components/QuestionTags';
import { PracticeEngine } from '../components/PracticeEngine';
import type { Bookmark as BookmarkRow, Question } from '../types/database';

type RevisionTab = 'bookmarked' | 'incorrect' | 'marked' | 'recent';

interface RevisionItem {
  id: string;
  question: Question;
  bookmarkId?: string;
  statusLabel?: string;
  timestamp: string;
}

export const RevisionCentrePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<RevisionTab>('bookmarked');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [chapterFilter, setChapterFilter] = useState('all');
  const [practicing, setPracticing] = useState(false);
  const [loading, setLoading] = useState(true);

  const [bookmarked, setBookmarked] = useState<RevisionItem[]>([]);
  const [incorrect, setIncorrect] = useState<RevisionItem[]>([]);
  const [marked, setMarked] = useState<RevisionItem[]>([]);
  const [recent, setRecent] = useState<RevisionItem[]>([]);

  const loadAll = useCallback(async () => {
    const client = supabase;
    if (!client || !user) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const [bmRes, prRes, attemptsRes, resultsRes] = await Promise.all([
      client
        .from('bookmarks')
        .select('id, created_at, question:questions(*, subject:subjects(name), chapter:chapters(name), options:question_options(*))')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      client
        .from('practice_responses')
        .select('id, evaluation_status, created_at, question:questions(*, subject:subjects(name), chapter:chapters(name), options:question_options(*))')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(80),
      client
        .from('attempts')
        .select('id')
        .eq('user_id', user.id),
      client
        .from('results')
        .select('created_at, question_results')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
    ]);

    // 1. Bookmarked
    const bmItems: RevisionItem[] = ((bmRes.data as unknown as BookmarkRow[]) ?? [])
      .filter((b) => Boolean(b.question))
      .map((b) => ({
        id: `bm-${b.id}`,
        bookmarkId: b.id,
        question: b.question!,
        statusLabel: 'Bookmarked',
        timestamp: b.created_at,
      }));
    setBookmarked(bmItems);

    // 2. Practice responses (recent + incorrect)
    const prRows = (prRes.data as unknown as Array<{
      id: string;
      evaluation_status: string;
      created_at: string;
      question: Question | null;
    }>) ?? [];

    const seenRecent = new Set<string>();
    const recentItems: RevisionItem[] = [];
    const seenInc = new Set<string>();
    const incItems: RevisionItem[] = [];

    for (const row of prRows) {
      if (!row.question) continue;
      if (!seenRecent.has(row.question.id)) {
        seenRecent.add(row.question.id);
        recentItems.push({
          id: `rec-${row.id}`,
          question: row.question,
          statusLabel: row.evaluation_status,
          timestamp: row.created_at,
        });
      }
      if (row.evaluation_status === 'incorrect' && !seenInc.has(row.question.id)) {
        seenInc.add(row.question.id);
        incItems.push({
          id: `inc-${row.id}`,
          question: row.question,
          statusLabel: 'Incorrect',
          timestamp: row.created_at,
        });
      }
    }

    // Also pull incorrect questions from mock test results
    const mockIncIds: string[] = [];
    for (const res of (resultsRes.data as Array<{ created_at: string; question_results?: Array<{ question_id: string; status: string }> }>) ?? []) {
      for (const qr of res.question_results ?? []) {
        if (qr.status === 'incorrect' && !seenInc.has(qr.question_id)) {
          seenInc.add(qr.question_id);
          mockIncIds.push(qr.question_id);
        }
      }
    }

    if (mockIncIds.length > 0) {
      const { data: qData } = await client
        .from('questions')
        .select('*, subject:subjects(name), chapter:chapters(name), options:question_options(*)')
        .in('id', mockIncIds.slice(0, 40));
      for (const q of (qData as Question[]) ?? []) {
        incItems.push({
          id: `minc-${q.id}`,
          question: q,
          statusLabel: 'Incorrect (Mock)',
          timestamp: q.updated_at,
        });
      }
    }

    setRecent(recentItems);
    setIncorrect(incItems);

    // 3. Marked for review from CBT attempts
    const attemptIds = ((attemptsRes.data as Array<{ id: string }>) ?? []).map((a) => a.id);
    if (attemptIds.length > 0) {
      const { data: markedResp } = await client
        .from('responses')
        .select('id, question_id, palette_status, server_updated_at')
        .in('attempt_id', attemptIds)
        .in('palette_status', ['marked_for_review', 'answered_and_marked']);

      const markedQIds = Array.from(
        new Set(((markedResp as Array<{ question_id: string }>) ?? []).map((r) => r.question_id))
      );

      if (markedQIds.length > 0) {
        const { data: mqData } = await client
          .from('questions')
          .select('*, subject:subjects(name), chapter:chapters(name), options:question_options(*)')
          .in('id', markedQIds);
        setMarked(
          ((mqData as Question[]) ?? []).map((q) => ({
            id: `mk-${q.id}`,
            question: q,
            statusLabel: 'Marked for Review',
            timestamp: q.updated_at,
          }))
        );
      } else {
        setMarked([]);
      }
    } else {
      setMarked([]);
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const removeBookmark = async (bookmarkId?: string) => {
    if (!supabase || !bookmarkId) return;
    const { error } = await supabase.from('bookmarks').delete().eq('id', bookmarkId);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setBookmarked((prev) => prev.filter((item) => item.bookmarkId !== bookmarkId));
    showToast('Bookmark removed', 'info');
  };

  const activeList =
    tab === 'bookmarked'
      ? bookmarked
      : tab === 'incorrect'
      ? incorrect
      : tab === 'marked'
      ? marked
      : recent;

  const subjects = useMemo(
    () =>
      Array.from(
        new Set(activeList.map((i) => i.question.subject?.name).filter((n): n is string => Boolean(n)))
      ).sort(),
    [activeList]
  );

  const chapters = useMemo(
    () =>
      Array.from(
        new Set(
          activeList
            .filter((i) => subjectFilter === 'all' || i.question.subject?.name === subjectFilter)
            .map((i) => i.question.chapter?.name)
            .filter((n): n is string => Boolean(n))
        )
      ).sort(),
    [activeList, subjectFilter]
  );

  const filtered = useMemo(
    () =>
      activeList.filter((i) => {
        if (subjectFilter !== 'all' && i.question.subject?.name !== subjectFilter) return false;
        if (chapterFilter !== 'all' && i.question.chapter?.name !== chapterFilter) return false;
        return true;
      }),
    [activeList, chapterFilter, subjectFilter]
  );

  const practiceQuestions = useMemo(() => filtered.map((i) => i.question), [filtered]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
        <div>
          <h1>Revision Centre</h1>
          <p style={{ margin: 0, fontSize: '0.92rem' }}>
            Reattempt bookmarked, incorrect, marked-for-review, and recently practiced questions in one focused workspace.
          </p>
        </div>
        {filtered.length > 0 && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setPracticing((p) => !p)}
          >
            <Play size={16} />
            <span>{practicing ? 'Back to List' : `Reattempt All (${filtered.length})`}</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        {(
          [
            { id: 'bookmarked', label: 'Bookmarked', count: bookmarked.length, icon: Bookmark },
            { id: 'incorrect', label: 'Incorrect', count: incorrect.length, icon: XCircle },
            { id: 'marked', label: 'Marked for Review', count: marked.length, icon: Flag },
            { id: 'recent', label: 'Recently Attempted', count: recent.length, icon: Clock },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setTab(t.id);
                setSubjectFilter('all');
                setChapterFilter('all');
                setPracticing(false);
              }}
            >
              <Icon size={14} />
              <span>{t.label}</span>
              <span className={`badge ${active ? 'badge-info' : 'badge-neutral'}`} style={{ marginLeft: '0.15rem' }}>
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      {!practicing && (
        <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <select
            className="form-select"
            style={{ width: 'auto', minWidth: 160, maxWidth: '100%', flex: '1 1 160px' }}
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setChapterFilter('all');
            }}
            aria-label="Filter by subject"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: 180, maxWidth: '100%', flex: '1 1 180px' }}
            value={chapterFilter}
            onChange={(e) => setChapterFilter(e.target.value)}
            aria-label="Filter by chapter"
          >
            <option value="all">All Chapters</option>
            {chapters.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>

          {(subjectFilter !== 'all' || chapterFilter !== 'all') && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSubjectFilter('all');
                setChapterFilter('all');
              }}
            >
              <RotateCcw size={14} /> Reset
            </button>
          )}
        </div>
      )}

      {practicing ? (
        <PracticeEngine questions={practiceQuestions} loading={loading} />
      ) : loading ? (
        <div className="card">
          <div className="skeleton" style={{ height: '1.5rem', width: '40%', marginBottom: '0.75rem' }} />
          <div className="skeleton" style={{ height: '4rem', width: '100%' }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem' }}>
          <p style={{ margin: 0 }}>
            No questions in this revision category yet. Keep practicing chapters and mock tests to build your revision queue.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {filtered.map((item) => (
            <div
              key={item.id}
              className="card"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.5rem' }}>
                  {item.statusLabel && (
                    <span
                      className={`badge ${
                        item.statusLabel.toLowerCase().includes('incorrect')
                          ? 'badge-danger'
                          : item.statusLabel === 'correct'
                          ? 'badge-success'
                          : 'badge-info'
                      }`}
                      style={{ textTransform: 'capitalize' }}
                    >
                      {item.statusLabel}
                    </span>
                  )}
                  {item.question.exam_year && (
                    <span className="badge badge-neutral">
                      {item.question.exam_year} {item.question.session}
                    </span>
                  )}
                </div>
                <QuestionTags
                  subjectName={item.question.subject?.name}
                  chapterName={item.question.chapter?.name}
                  topic={item.question.topic}
                  difficulty={item.question.difficulty}
                  questionType={item.question.question_type}
                />
                <div style={{ fontSize: '0.96rem', marginTop: '0.6rem', lineHeight: 1.6 }}>
                  <MathText text={item.question.statement_en} />
                </div>
              </div>

              {tab === 'bookmarked' && item.bookmarkId && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => removeBookmark(item.bookmarkId)}
                  aria-label="Remove bookmark"
                  title="Remove bookmark"
                >
                  <Trash2 size={16} color="var(--status-danger)" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
