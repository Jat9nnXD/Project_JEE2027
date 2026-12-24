import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  Play,
  RotateCcw,
  Search,
  Send,
  Target,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MathText } from '../components/MathText';
import { QuestionTags } from '../components/QuestionTags';
import type {
  Chapter,
  PracticeMode,
  PracticeSessionResult,
  Question,
  QuestionDifficulty,
  QuestionType,
  Subject,
  VerificationStatus,
} from '../types/database';

interface ChapterSummary {
  total: number;
  easy: number;
  medium: number;
  hard: number;
  attempted: number;
  correct: number;
  incorrect: number;
}

interface InstantEval {
  is_correct: boolean;
  is_dropped: boolean;
  correct_option_labels: string[];
  numerical_answer: number | null;
  explanation_en: string;
  source_reference: string;
}

interface SessionAnswer {
  selected_options: string[];
  numerical_response: string;
  time_spent_seconds: number;
}

type ViewMode = 'library' | 'configure' | 'session' | 'results';

const SESSION_LENGTHS = [10, 15, 20, 30, 45] as const;

export const ChapterPracticePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [view, setView] = useState<ViewMode>('library');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [subjectCounts, setSubjectCounts] = useState<Record<string, number>>({});
  const [chapterSummaries, setChapterSummaries] = useState<Record<string, ChapterSummary>>({});
  const [incorrectQuestionIds, setIncorrectQuestionIds] = useState<Set<string>>(new Set());
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());

  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'order' | 'questions' | 'accuracy' | 'name'>('questions');
  const [loadingLibrary, setLoadingLibrary] = useState(true);

  // Advanced server-side filters
  const [filterYear, setFilterYear] = useState('');
  const [filterSession, setFilterSession] = useState('');
  const [filterShift, setFilterShift] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState<'' | QuestionDifficulty>('');
  const [filterType, setFilterType] = useState<'' | QuestionType>('');
  const [filterVerification, setFilterVerification] = useState<'' | VerificationStatus>('');
  const [filterTopic, setFilterTopic] = useState('');

  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const [availableSessions, setAvailableSessions] = useState<string[]>([]);
  const [availableShifts, setAvailableShifts] = useState<string[]>([]);
  const [availableTopics, setAvailableTopics] = useState<string[]>([]);

  // Practice configuration
  const [sessionLength, setSessionLength] = useState<number>(15);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('learn');
  const [startingSession, setStartingSession] = useState(false);

  // Active session state
  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, SessionAnswer>>({});
  const [instantEvals, setInstantEvals] = useState<Record<string, InstantEval>>({});
  const [checkingInstant, setCheckingInstant] = useState(false);
  const [submittingSession, setSubmittingSession] = useState(false);
  const [sessionResult, setSessionResult] = useState<PracticeSessionResult | null>(null);

  const sessionStartRef = useRef<number>(0);
  const qTimeRef = useRef<Record<string, number>>({});
  const activeQIdRef = useRef<string | null>(null);

  // Load subjects, global counts, bookmarks, and student's past incorrect questions
  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoadingLibrary(false);
      return;
    }

    const loadInitial = async () => {
      const [{ data: subjData }, { data: allQs }] = await Promise.all([
        client.from('subjects').select('*').order('display_order'),
        client.from('questions').select('subject_id').eq('is_archived', false),
      ]);

      const subjList = (subjData as Subject[]) ?? [];
      setSubjects(subjList);

      const sCounts: Record<string, number> = {};
      for (const row of (allQs as Array<{ subject_id: string }>) ?? []) {
        sCounts[row.subject_id] = (sCounts[row.subject_id] ?? 0) + 1;
      }
      setSubjectCounts(sCounts);

      if (subjList.length > 0) setSelectedSubjectId(subjList[0].id);
      else setLoadingLibrary(false);

      if (user) {
        const [{ data: bmData }, { data: prData }] = await Promise.all([
          client.from('bookmarks').select('question_id').eq('user_id', user.id),
          client
            .from('practice_responses')
            .select('question_id, evaluation_status')
            .eq('user_id', user.id),
        ]);
        if (bmData) {
          setBookmarkedIds(new Set(bmData.map((b: { question_id: string }) => b.question_id)));
        }
        const inc = new Set<string>();
        for (const row of (prData as Array<{ question_id: string; evaluation_status: string }>) ?? []) {
          if (row.evaluation_status === 'incorrect') inc.add(row.question_id);
        }
        setIncorrectQuestionIds(inc);
      }
    };

    loadInitial();
  }, [user]);

  // Load chapters + real difficulty counts + student attempt history for selected subject
  useEffect(() => {
    const client = supabase;
    if (!client || !selectedSubjectId) return;

    const loadChapters = async () => {
      setLoadingLibrary(true);
      const [{ data: chapData }, { data: qData }] = await Promise.all([
        client
          .from('chapters')
          .select('*')
          .eq('subject_id', selectedSubjectId)
          .order('display_order'),
        client
          .from('questions')
          .select('id, chapter_id, difficulty')
          .eq('subject_id', selectedSubjectId)
          .eq('is_archived', false),
      ]);

      const chapList = (chapData as Chapter[]) ?? [];
      setChapters(chapList);

      const qToChap = new Map<string, string>();
      const summaries: Record<string, ChapterSummary> = {};
      for (const c of chapList) {
        summaries[c.id] = { total: 0, easy: 0, medium: 0, hard: 0, attempted: 0, correct: 0, incorrect: 0 };
      }

      for (const q of (qData as Array<{ id: string; chapter_id: string | null; difficulty: QuestionDifficulty | null }>) ?? []) {
        if (!q.chapter_id || !summaries[q.chapter_id]) continue;
        qToChap.set(q.id, q.chapter_id);
        const s = summaries[q.chapter_id];
        s.total += 1;
        if (q.difficulty === 'easy') s.easy += 1;
        else if (q.difficulty === 'medium') s.medium += 1;
        else if (q.difficulty === 'hard') s.hard += 1;
      }

      if (user && qToChap.size > 0) {
        const [{ data: prRows }, { data: resRows }] = await Promise.all([
          client
            .from('practice_responses')
            .select('question_id, evaluation_status')
            .eq('user_id', user.id),
          client
            .from('results')
            .select('question_results')
            .eq('user_id', user.id),
        ]);

        const tally = (qId: string, status: string) => {
          if (status !== 'correct' && status !== 'incorrect') return;
          const chapId = qToChap.get(qId);
          if (!chapId || !summaries[chapId]) return;
          summaries[chapId].attempted += 1;
          if (status === 'correct') summaries[chapId].correct += 1;
          else summaries[chapId].incorrect += 1;
        };

        for (const r of (prRows as Array<{ question_id: string; evaluation_status: string }>) ?? []) {
          tally(r.question_id, r.evaluation_status);
        }
        for (const res of (resRows as Array<{ question_results?: Array<{ question_id: string; status: string }> }>) ?? []) {
          for (const qr of res.question_results ?? []) {
            tally(qr.question_id, qr.status);
          }
        }
      }

      setChapterSummaries(summaries);
      setLoadingLibrary(false);
    };

    loadChapters();
  }, [selectedSubjectId, user]);

  // Load distinct filter metadata for selected chapter
  useEffect(() => {
    const client = supabase;
    if (!client || !selectedChapter) return;
    client
      .from('questions')
      .select('exam_year, session, shift, topic')
      .eq('chapter_id', selectedChapter.id)
      .eq('is_archived', false)
      .then(({ data }) => {
        const rows = (data as Array<{ exam_year: number | null; session: string | null; shift: string | null; topic: string | null }>) ?? [];
        setAvailableYears(
          Array.from(new Set(rows.map((r) => r.exam_year).filter((y): y is number => y !== null))).sort((a, b) => b - a)
        );
        setAvailableSessions(
          Array.from(new Set(rows.map((r) => r.session).filter((s): s is string => Boolean(s && s.trim())))).sort()
        );
        setAvailableShifts(
          Array.from(new Set(rows.map((r) => r.shift).filter((s): s is string => Boolean(s && s.trim())))).sort()
        );
        setAvailableTopics(
          Array.from(new Set(rows.map((r) => r.topic).filter((t): t is string => Boolean(t && t.trim())))).sort()
        );
      });
  }, [selectedChapter]);

  // Zero-rerender per-question timer ref
  useEffect(() => {
    if (view !== 'session') return;
    activeQIdRef.current = sessionQuestions[currentIndex]?.id ?? null;
    const id = window.setInterval(() => {
      const qId = activeQIdRef.current;
      if (qId) qTimeRef.current[qId] = (qTimeRef.current[qId] ?? 0) + 1;
    }, 1000);
    return () => window.clearInterval(id);
  }, [view, currentIndex, sessionQuestions]);

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = chapters.filter((c) => !q || c.name.toLowerCase().includes(q));
    return [...list].sort((a, b) => {
      const sa = chapterSummaries[a.id] ?? { total: 0, attempted: 0, correct: 0 };
      const sb = chapterSummaries[b.id] ?? { total: 0, attempted: 0, correct: 0 };
      if (sortBy === 'questions') return sb.total - sa.total;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'accuracy') {
        const accA = sa.attempted > 0 ? sa.correct / sa.attempted : -1;
        const accB = sb.attempted > 0 ? sb.correct / sb.attempted : -1;
        return accB - accA;
      }
      return a.display_order - b.display_order;
    });
  }, [chapters, chapterSummaries, searchQuery, sortBy]);

  const resetFilters = () => {
    setFilterYear('');
    setFilterSession('');
    setFilterShift('');
    setFilterDifficulty('');
    setFilterType('');
    setFilterVerification('');
    setFilterTopic('');
  };

  const openChapterConfig = (chapter: Chapter) => {
    setSelectedChapter(chapter);
    resetFilters();
    setView('configure');
  };

  const startSession = useCallback(
    async (customQuestions?: Question[]) => {
      if (customQuestions && customQuestions.length > 0) {
        setSessionQuestions(customQuestions);
        setCurrentIndex(0);
        setAnswers({});
        setInstantEvals({});
        setSessionResult(null);
        qTimeRef.current = {};
        sessionStartRef.current = Date.now();
        setView('session');
        return;
      }

      if (!supabase || !selectedChapter) return;
      setStartingSession(true);

      let query = supabase
        .from('questions')
        .select('*, subject:subjects(name), chapter:chapters(name), options:question_options(*)')
        .eq('chapter_id', selectedChapter.id)
        .eq('is_archived', false);

      if (filterYear) query = query.eq('exam_year', Number(filterYear));
      if (filterSession) query = query.eq('session', filterSession);
      if (filterShift) query = query.eq('shift', filterShift);
      if (filterDifficulty) query = query.eq('difficulty', filterDifficulty);
      if (filterType) query = query.eq('question_type', filterType);
      if (filterVerification) query = query.eq('verification_status', filterVerification);
      if (filterTopic) query = query.eq('topic', filterTopic);
      if (practiceMode === 'pyq') {
        query = query.not('exam_year', 'is', null);
      }

      const { data, error } = await query.limit(100);
      setStartingSession(false);

      if (error) {
        showToast(error.message, 'error');
        return;
      }

      let pool = (data as Question[]) ?? [];
      // Deduplicate by question ID
      const seen = new Set<string>();
      pool = pool.filter((q) => {
        if (seen.has(q.id)) return false;
        seen.add(q.id);
        return true;
      });

      if (practiceMode === 'weak') {
        pool.sort((a, b) => {
          const aWeak = incorrectQuestionIds.has(a.id) ? 0 : 1;
          const bWeak = incorrectQuestionIds.has(b.id) ? 0 : 1;
          return aWeak - bWeak;
        });
      }

      const selected = pool.slice(0, sessionLength);
      if (selected.length === 0) {
        showToast('No questions match your selected filters. Try resetting a filter.', 'warning');
        return;
      }

      setSessionQuestions(selected);
      setCurrentIndex(0);
      setAnswers({});
      setInstantEvals({});
      setSessionResult(null);
      qTimeRef.current = {};
      sessionStartRef.current = Date.now();
      setView('session');
    },
    [
      filterDifficulty,
      filterSession,
      filterShift,
      filterTopic,
      filterType,
      filterVerification,
      filterYear,
      incorrectQuestionIds,
      practiceMode,
      selectedChapter,
      sessionLength,
      showToast,
    ]
  );

  const currentQuestion = sessionQuestions[currentIndex];
  const currentAnswer: SessionAnswer = currentQuestion
    ? answers[currentQuestion.id] ?? { selected_options: [], numerical_response: '', time_spent_seconds: 0 }
    : { selected_options: [], numerical_response: '', time_spent_seconds: 0 };

  const toggleOption = (label: string) => {
    if (!currentQuestion) return;
    if (practiceMode === 'learn' && instantEvals[currentQuestion.id]) return;

    const nextSelected =
      currentQuestion.question_type === 'mcq_single'
        ? [label]
        : currentAnswer.selected_options.includes(label)
        ? currentAnswer.selected_options.filter((x) => x !== label)
        : [...currentAnswer.selected_options, label];

    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: { ...currentAnswer, selected_options: nextSelected },
    }));
  };

  const handleNumericalChange = (value: string) => {
    if (!currentQuestion) return;
    if (practiceMode === 'learn' && instantEvals[currentQuestion.id]) return;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: { ...currentAnswer, numerical_response: value },
    }));
  };

  const handleCheckInstant = async () => {
    if (!supabase || !currentQuestion) return;
    setCheckingInstant(true);
    const { data, error } = await supabase.rpc('evaluate_practice_answer', {
      p_question_id: currentQuestion.id,
      p_selected_options: currentAnswer.selected_options,
      p_numerical_response: currentAnswer.numerical_response,
    });
    setCheckingInstant(false);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setInstantEvals((prev) => ({ ...prev, [currentQuestion.id]: data as InstantEval }));
  };

  const handleToggleBookmark = async (questionId: string) => {
    if (!supabase || !user) return;
    const isBm = bookmarkedIds.has(questionId);
    if (isBm) {
      const { error } = await supabase
        .from('bookmarks')
        .delete()
        .eq('user_id', user.id)
        .eq('question_id', questionId);
      if (!error) {
        setBookmarkedIds((prev) => {
          const next = new Set(prev);
          next.delete(questionId);
          return next;
        });
        showToast('Bookmark removed', 'info');
      }
    } else {
      const { error } = await supabase
        .from('bookmarks')
        .insert({ user_id: user.id, question_id: questionId });
      if (!error) {
        setBookmarkedIds((prev) => new Set(prev).add(questionId));
        showToast('Question bookmarked', 'success');
      }
    }
  };

  const handleSubmitSession = async () => {
    if (!supabase || sessionQuestions.length === 0) return;
    setSubmittingSession(true);
    const totalDuration = Math.max(0, Math.round((Date.now() - sessionStartRef.current) / 1000));

    const items = sessionQuestions.map((q) => {
      const a = answers[q.id];
      return {
        question_id: q.id,
        selected_options: a?.selected_options ?? [],
        numerical_response: a?.numerical_response ?? '',
        time_spent_seconds: qTimeRef.current[q.id] ?? 0,
      };
    });

    const { data, error } = await supabase.rpc('complete_practice_session', {
      p_subject_id: selectedSubjectId || null,
      p_chapter_id: selectedChapter?.id ?? null,
      p_practice_mode: practiceMode,
      p_difficulty_filter: filterDifficulty || 'all',
      p_duration_seconds: totalDuration,
      p_filters_snapshot: {
        exam_year: filterYear || null,
        session: filterSession || null,
        shift: filterShift || null,
        question_type: filterType || null,
        verification_status: filterVerification || null,
        topic: filterTopic || null,
      },
      p_items: items,
    });

    setSubmittingSession(false);

    if (error) {
      showToast(error.message, 'error');
      return;
    }

    const result = data as PracticeSessionResult;
    setSessionResult(result);

    // Update incorrect set locally for immediate weak-question retry
    setIncorrectQuestionIds((prev) => {
      const next = new Set(prev);
      for (const rev of result.reviews) {
        if (rev.status === 'incorrect') next.add(rev.question_id);
      }
      return next;
    });

    setView('results');
    showToast('Practice session evaluated and saved!', 'success');
  };

  const handleRetryIncorrect = () => {
    if (!sessionResult) return;
    const wrongIds = new Set(
      sessionResult.reviews.filter((r) => r.status === 'incorrect').map((r) => r.question_id)
    );
    const retryQs = sessionQuestions.filter((q) => wrongIds.has(q.id));
    if (retryQs.length === 0) {
      showToast('No incorrect questions to retry!', 'info');
      return;
    }
    startSession(retryQs);
  };

  // --- VIEW 1: SUBJECT & CHAPTER LIBRARY ---
  if (view === 'library') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div>
          <h1>Chapter-wise PYQ Practice</h1>
          <p style={{ margin: 0, fontSize: '0.92rem' }}>
            Select a subject and chapter to practice real JEE Main questions with smart modes, server-side filters, and tracked accuracy.
          </p>
        </div>

        {/* Subject Selection Cards */}
        <div className="grid-3">
          {subjects.map((subj) => {
            const active = subj.id === selectedSubjectId;
            const totalQs = subjectCounts[subj.id] ?? 0;
            return (
              <button
                key={subj.id}
                type="button"
                className={`card card-interactive ${active ? 'active-subject' : ''}`}
                onClick={() => setSelectedSubjectId(subj.id)}
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderColor: active ? 'var(--accent-primary)' : undefined,
                  backgroundColor: active ? 'var(--accent-soft)' : undefined,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem', color: active ? 'var(--accent-text)' : 'var(--text-primary)' }}>
                    {subj.name}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                    {totalQs} {totalQs === 1 ? 'Question' : 'Questions'} available
                  </div>
                </div>
                <span className={`badge ${active ? 'badge-info' : 'badge-neutral'}`}>{totalQs} Qs</span>
              </button>
            );
          })}
        </div>

        {/* Search & Sort Toolbar */}
        <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 240px' }}>
            <Search size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="search"
              className="form-input"
              placeholder="Search chapters..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '2.1rem' }}
            />
          </div>
          <select
            className="form-select"
            style={{ width: 'auto', minWidth: 190 }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort chapters"
          >
            <option value="questions">Sort: Most Questions</option>
            <option value="order">Sort: Syllabus Order</option>
            <option value="accuracy">Sort: Accuracy</option>
            <option value="name">Sort: Alphabetical</option>
          </select>
        </div>

        {/* Chapter Grid */}
        {loadingLibrary ? (
          <div className="grid-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="card">
                <div className="skeleton" style={{ height: '1.25rem', width: '70%', marginBottom: '0.6rem' }} />
                <div className="skeleton" style={{ height: '3.5rem', width: '100%' }} />
              </div>
            ))}
          </div>
        ) : filteredChapters.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
            <p style={{ margin: 0 }}>No chapters match your search.</p>
          </div>
        ) : (
          <div className="grid-3">
            {filteredChapters.map((chap) => {
              const s = chapterSummaries[chap.id] ?? {
                total: 0, easy: 0, medium: 0, hard: 0, attempted: 0, correct: 0, incorrect: 0,
              };
              const accuracy = s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : null;
              const progressPct = s.total > 0 ? Math.min(1, s.attempted / s.total) : 0;

              return (
                <div
                  key={chap.id}
                  className="card card-interactive"
                  style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                      <h3 style={{ margin: 0, fontSize: '0.98rem' }}>{chap.name}</h3>
                      <span className="badge badge-neutral" style={{ flexShrink: 0 }}>{s.total} Qs</span>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.6rem' }}>
                      {s.easy > 0 && <span className="badge badge-easy">{s.easy} Easy</span>}
                      {s.medium > 0 && <span className="badge badge-medium">{s.medium} Med</span>}
                      {s.hard > 0 && <span className="badge badge-hard">{s.hard} Hard</span>}
                      {s.total === 0 && <span className="badge badge-neutral">No questions yet</span>}
                    </div>

                    <div style={{ marginTop: '0.8rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                        <span>Attempted: {s.attempted}</span>
                        <span>Accuracy: {accuracy !== null ? `${accuracy}%` : '—'}</span>
                      </div>
                      <div style={{ height: 6, borderRadius: 999, backgroundColor: 'var(--bg-muted)', overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%',
                            width: '100%',
                            backgroundColor: 'var(--accent-primary)',
                            transformOrigin: 'left center',
                            transform: `scaleX(${progressPct}) translateZ(0)`,
                            transition: 'transform var(--dur-normal) var(--ease-snappy)',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`btn btn-sm ${s.total > 0 ? 'btn-primary' : 'btn-secondary'}`}
                    disabled={s.total === 0}
                    onClick={() => openChapterConfig(chap)}
                    style={{ width: '100%' }}
                  >
                    <Play size={14} />
                    <span>{s.total > 0 ? 'Configure & Practice' : 'Coming Soon'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // --- VIEW 2: PRACTICE CONFIGURATION & ADVANCED FILTERS ---
  if (view === 'configure' && selectedChapter) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '880px' }}>
        <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setView('library')}>
          <ArrowLeft size={16} /> Back to Chapter Library
        </button>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h1 style={{ marginBottom: '0.25rem' }}>{selectedChapter.name}</h1>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>
                Configure your practice mode, session length, and server-side JEE PYQ filters.
              </p>
            </div>
            <span className="badge badge-info">
              {chapterSummaries[selectedChapter.id]?.total ?? 0} questions in chapter
            </span>
          </div>
        </div>

        {/* Practice Mode Selection */}
        <div className="card">
          <h3 style={{ marginBottom: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Target size={17} style={{ color: 'var(--accent-primary)' }} /> Practice Mode
          </h3>
          <div className="grid-2">
            {(
              [
                { id: 'learn', title: 'Learn Mode', desc: 'Instant evaluation and step-by-step explanation after each question.' },
                { id: 'test', title: 'Test Mode', desc: 'Hide answers until the session is submitted for real exam simulation.' },
                { id: 'weak', title: 'Weak Questions Mode', desc: 'Prioritizes your previously incorrect questions first.' },
                { id: 'pyq', title: 'PYQ Mode', desc: 'Focuses strictly on questions with verified JEE Main year metadata.' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                className="card card-interactive"
                onClick={() => setPracticeMode(m.id)}
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderColor: practiceMode === m.id ? 'var(--accent-primary)' : undefined,
                  backgroundColor: practiceMode === m.id ? 'var(--accent-soft)' : undefined,
                }}
              >
                <div style={{ fontWeight: 600, fontSize: '0.95rem', color: practiceMode === m.id ? 'var(--accent-text)' : 'var(--text-primary)' }}>
                  {m.title}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>{m.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Question Count + Advanced Filters */}
        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Filter size={17} style={{ color: 'var(--accent-primary)' }} /> Session Size &amp; Advanced Filters
            </h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
              Reset Filters
            </button>
          </div>

          <div className="form-group">
            <label className="form-label">Number of Questions</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {SESSION_LENGTHS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`btn btn-sm ${sessionLength === n ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setSessionLength(n)}
                >
                  {n} Questions
                </button>
              ))}
            </div>
          </div>

          <div className="grid-3">
            <div className="form-group">
              <label className="form-label" htmlFor="f-diff">Difficulty</label>
              <select id="f-diff" className="form-select" value={filterDifficulty} onChange={(e) => setFilterDifficulty(e.target.value as typeof filterDifficulty)}>
                <option value="">All Levels</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="f-year">Exam Year</label>
              <select id="f-year" className="form-select" value={filterYear} onChange={(e) => setFilterYear(e.target.value)}>
                <option value="">All Years</option>
                {availableYears.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="f-type">Question Type</label>
              <select id="f-type" className="form-select" value={filterType} onChange={(e) => setFilterType(e.target.value as typeof filterType)}>
                <option value="">All Types</option>
                <option value="mcq_single">MCQ (Single Correct)</option>
                <option value="mcq_multi">MCQ (Multiple Correct)</option>
                <option value="numerical">Numerical</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="f-session">Session</label>
              <select id="f-session" className="form-select" value={filterSession} onChange={(e) => setFilterSession(e.target.value)}>
                <option value="">All Sessions</option>
                {availableSessions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="f-shift">Shift</label>
              <select id="f-shift" className="form-select" value={filterShift} onChange={(e) => setFilterShift(e.target.value)}>
                <option value="">All Shifts</option>
                {availableShifts.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="f-verif">Verification Status</label>
              <select id="f-verif" className="form-select" value={filterVerification} onChange={(e) => setFilterVerification(e.target.value as typeof filterVerification)}>
                <option value="">Any Status</option>
                <option value="officially_verified">Officially Verified</option>
                <option value="independently_reviewed">Independently Reviewed</option>
                <option value="pending_verification">Pending Verification</option>
              </select>
            </div>
          </div>

          {availableTopics.length > 0 && (
            <div className="form-group">
              <label className="form-label" htmlFor="f-topic">Topic</label>
              <select id="f-topic" className="form-select" value={filterTopic} onChange={(e) => setFilterTopic(e.target.value)}>
                <option value="">All Topics</option>
                {availableTopics.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary"
            disabled={startingSession}
            onClick={() => startSession()}
          >
            <Play size={16} />
            <span>{startingSession ? 'Loading Questions...' : 'Start Practice Session'}</span>
          </button>
        </div>
      </div>
    );
  }

  // --- VIEW 3: ACTIVE PRACTICE SESSION ---
  if (view === 'session' && currentQuestion) {
    const instant = instantEvals[currentQuestion.id];
    const isBookmarked = bookmarkedIds.has(currentQuestion.id);
    const answeredCount = sessionQuestions.filter((q) => {
      const a = answers[q.id];
      return q.question_type === 'numerical'
        ? Boolean(a?.numerical_response.trim())
        : (a?.selected_options.length ?? 0) > 0;
    }).length;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', padding: '0.85rem 1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setView('library')}>
              <ArrowLeft size={15} /> Exit
            </button>
            <strong>{selectedChapter?.name}</strong>
            <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>{practiceMode} mode</span>
            <span className="badge badge-neutral">
              {answeredCount} / {sessionQuestions.length} answered
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleSubmitSession}
            disabled={submittingSession}
          >
            <Send size={14} />
            <span>{submittingSession ? 'Evaluating...' : 'Submit & View Results'}</span>
          </button>
        </div>

        {/* Question Card */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                <strong>Question {currentIndex + 1} of {sessionQuestions.length}</strong>
                {currentQuestion.exam_year && (
                  <span className="badge badge-neutral">
                    {currentQuestion.exam_year} {currentQuestion.session} {currentQuestion.shift}
                  </span>
                )}
              </div>
              <QuestionTags
                subjectName={currentQuestion.subject?.name}
                chapterName={currentQuestion.chapter?.name}
                topic={currentQuestion.topic}
                difficulty={currentQuestion.difficulty}
                questionType={currentQuestion.question_type}
              />
            </div>
            <button
              type="button"
              className={`btn btn-sm ${isBookmarked ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleToggleBookmark(currentQuestion.id)}
            >
              <Bookmark size={14} />
              <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
            </button>
          </div>

          <div style={{ fontSize: '1.02rem', lineHeight: 1.65 }}>
            <MathText text={currentQuestion.statement_en} />
            {currentQuestion.image_url && (
              <div style={{ marginTop: '0.75rem' }}>
                <img
                  src={currentQuestion.image_url}
                  alt="Question diagram"
                  style={{ maxWidth: '100%', maxHeight: '320px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}
                />
              </div>
            )}
          </div>

          {currentQuestion.question_type === 'numerical' ? (
            <div className="form-group" style={{ maxWidth: '280px' }}>
              <label htmlFor="chap-num" className="form-label">Numerical Answer</label>
              <input
                id="chap-num"
                type="text"
                inputMode="decimal"
                className="form-input"
                value={currentAnswer.numerical_response}
                onChange={(e) => handleNumericalChange(e.target.value)}
                disabled={practiceMode === 'learn' && Boolean(instant)}
                placeholder="Enter numerical value"
              />
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {(currentQuestion.options ?? [])
                .slice()
                .sort((a, b) => a.display_order - b.display_order)
                .map((opt) => {
                  const selected = currentAnswer.selected_options.includes(opt.option_label);
                  const isCorrect = instant?.correct_option_labels.includes(opt.option_label);
                  let borderColor = selected ? 'var(--accent-primary)' : 'var(--border-subtle)';
                  let bg = selected ? 'var(--accent-soft)' : 'var(--bg-surface)';
                  if (instant && practiceMode === 'learn') {
                    if (isCorrect) {
                      borderColor = 'var(--status-success)';
                      bg = 'var(--status-success-bg)';
                    } else if (selected && !isCorrect) {
                      borderColor = 'var(--status-danger)';
                      bg = 'var(--status-danger-bg)';
                    }
                  }
                  return (
                    <button
                      key={opt.option_label}
                      type="button"
                      onClick={() => toggleOption(opt.option_label)}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.75rem',
                        padding: '0.8rem 1rem',
                        borderRadius: 'var(--radius-sm)',
                        border: `1.5px solid ${borderColor}`,
                        backgroundColor: bg,
                        color: 'var(--text-primary)',
                        textAlign: 'left',
                        cursor: practiceMode === 'learn' && instant ? 'default' : 'pointer',
                      }}
                    >
                      <strong style={{ minWidth: '1.6rem' }}>({opt.option_label})</strong>
                      <div style={{ flex: 1 }}>
                        <MathText text={opt.option_text_en} />
                        {opt.image_url && (
                          <div style={{ marginTop: '0.4rem' }}>
                            <img src={opt.image_url} alt={`Option ${opt.option_label}`} style={{ maxHeight: '140px' }} />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="button" className="btn btn-secondary btn-sm" disabled={currentIndex === 0} onClick={() => setCurrentIndex((i) => i - 1)}>
                <ChevronLeft size={15} /> Previous
              </button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={currentIndex >= sessionQuestions.length - 1} onClick={() => setCurrentIndex((i) => i + 1)}>
                Next <ChevronRight size={15} />
              </button>
            </div>

            {practiceMode === 'learn' && !instant && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleCheckInstant}
                disabled={
                  checkingInstant ||
                  (currentQuestion.question_type === 'numerical'
                    ? !currentAnswer.numerical_response.trim()
                    : currentAnswer.selected_options.length === 0)
                }
              >
                {checkingInstant ? 'Checking...' : 'Check Answer'}
              </button>
            )}
          </div>

          {practiceMode === 'learn' && instant && (
            <div className={`alert ${instant.is_correct ? 'alert-info' : 'alert-danger'}`} style={{ flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                {instant.is_correct ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                <span>{instant.is_dropped ? 'Question Dropped' : instant.is_correct ? 'Correct Answer!' : 'Incorrect Answer'}</span>
              </div>
              <div>
                <strong>Correct Answer: </strong>
                {currentQuestion.question_type === 'numerical'
                  ? instant.numerical_answer ?? 'N/A'
                  : instant.correct_option_labels.join(', ') || 'N/A'}
              </div>
              {instant.explanation_en && (
                <div>
                  <strong>Explanation: </strong>
                  <MathText text={instant.explanation_en} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- VIEW 4: PRACTICE RESULTS & REVIEW ---
  if (view === 'results' && sessionResult) {
    const avgTime =
      sessionResult.attempted_count > 0
        ? Math.round(sessionResult.duration_seconds / sessionResult.attempted_count)
        : 0;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
          <div>
            <h1 style={{ marginBottom: '0.2rem' }}>Practice Session Summary</h1>
            <p style={{ margin: 0, fontSize: '0.9rem' }}>
              {selectedChapter?.name} &middot; Results saved securely to your practice history.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {sessionResult.incorrect_count > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleRetryIncorrect}>
                <RotateCcw size={14} /> Retry Incorrect ({sessionResult.incorrect_count})
              </button>
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setView('configure')}>
              <Play size={14} /> New Session
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setView('library')}>
              Chapter Library
            </button>
          </div>
        </div>

        <div className="grid-4">
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Score</div>
            <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700 }}>
              {sessionResult.total_score} / {sessionResult.max_marks}
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Accuracy</div>
            <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700 }}>
              {sessionResult.accuracy_percent}%
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Correct / Incorrect / Skipped</div>
            <div className="tabular-nums" style={{ fontSize: '1.35rem', fontWeight: 700 }}>
              <span style={{ color: 'var(--status-success)' }}>{sessionResult.correct_count}</span>
              {' / '}
              <span style={{ color: 'var(--status-danger)' }}>{sessionResult.incorrect_count}</span>
              {' / '}
              <span>{sessionResult.unattempted_count}</span>
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Clock size={13} /> Time / Avg per Q
            </div>
            <div className="tabular-nums" style={{ fontSize: '1.35rem', fontWeight: 700 }}>
              {sessionResult.duration_seconds}s ({avgTime}s/Q)
            </div>
          </div>
        </div>

        {/* Question-by-question review */}
        <div className="card">
          <h3 style={{ marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <BookOpen size={17} style={{ color: 'var(--accent-primary)' }} /> Answer Review &amp; Explanations
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {sessionResult.reviews.map((rev, idx) => {
              const qObj = sessionQuestions.find((q) => q.id === rev.question_id);
              return (
                <div
                  key={rev.question_id}
                  style={{
                    padding: '1rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <strong>Q{idx + 1}</strong>
                      <span
                        className={`badge ${
                          rev.status === 'correct'
                            ? 'badge-success'
                            : rev.status === 'incorrect'
                            ? 'badge-danger'
                            : 'badge-neutral'
                        }`}
                        style={{ textTransform: 'capitalize' }}
                      >
                        {rev.status}
                      </span>
                      {rev.difficulty && (
                        <span className={`badge badge-${rev.difficulty}`} style={{ textTransform: 'capitalize' }}>
                          {rev.difficulty}
                        </span>
                      )}
                      {rev.topic && <span className="badge badge-neutral">{rev.topic}</span>}
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleToggleBookmark(rev.question_id)}
                    >
                      <Bookmark size={14} /> {bookmarkedIds.has(rev.question_id) ? 'Bookmarked' : 'Bookmark'}
                    </button>
                  </div>

                  {qObj && (
                    <div style={{ fontSize: '0.94rem' }}>
                      <MathText text={qObj.statement_en} />
                    </div>
                  )}

                  <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    <strong>Correct Answer: </strong>
                    {qObj?.question_type === 'numerical'
                      ? rev.numerical_answer ?? 'N/A'
                      : rev.correct_option_labels.join(', ') || 'N/A'}
                    {' · '}
                    <span>Time: {rev.time_spent_seconds}s</span>
                    {' · '}
                    <span>Marks: {rev.marks_awarded}</span>
                  </div>

                  {rev.explanation_en && (
                    <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', paddingTop: '0.35rem', borderTop: '1px solid var(--border-subtle)' }}>
                      <strong>Explanation: </strong>
                      <MathText text={rev.explanation_en} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
      <TrendingUp size={18} />
      <span>Loading chapter practice...</span>
    </div>
  );
};
