import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, Cloud, CloudOff, Grid, Send, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../i18n';
import { MathText } from '../components/MathText';
import type { Attempt, ExamResponse, PaletteStatus, Test, TestQuestion } from '../types/database';
import styles from './ActiveExamPage.module.css';

type SyncState = 'synced' | 'syncing' | 'offline' | 'error';

interface LocalResponseState {
  selected_options: string[];
  numerical_response: string;
  palette_status: PaletteStatus;
  time_spent_seconds: number;
  client_updated_at: string;
}

function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

async function exitFullscreenSafely(): Promise<void> {
  try {
    if (
      typeof document !== 'undefined' &&
      document.fullscreenElement &&
      typeof document.exitFullscreen === 'function'
    ) {
      await document.exitFullscreen();
    }
  } catch {
    // Ignore browser rejection if fullscreen was already exited
  }
}

interface ExamTimerProps {
  expiresAt: string;
  totalDurationSec: number;
  onWarning: (msg: string) => void;
  onExpire: () => void;
}

const ExamTimer: React.FC<ExamTimerProps> = React.memo(({
  expiresAt,
  totalDurationSec,
  onWarning,
  onExpire,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000))
  );
  const warnedRef = useRef<Set<number>>(new Set());
  const expiredRef = useRef(false);
  const onWarningRef = useRef(onWarning);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onWarningRef.current = onWarning;
    onExpireRef.current = onExpire;
  }, [onWarning, onExpire]);

  useEffect(() => {
    const expiresMs = new Date(expiresAt).getTime();
    const tick = () => {
      const rem = Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
      setSecondsLeft(rem);

      const thresholds = [
        { mins: 30, secs: 1800 },
        { mins: 15, secs: 900 },
        { mins: 5, secs: 300 },
      ];
      for (const th of thresholds) {
        if (
          totalDurationSec > th.secs &&
          rem <= th.secs &&
          rem > 0 &&
          !warnedRef.current.has(th.mins)
        ) {
          warnedRef.current.add(th.mins);
          onWarningRef.current(`${th.mins} minutes remaining in your examination.`);
        }
      }

      if (rem <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current();
      }
    };

    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt, totalDurationSec]);

  return (
    <div
      className={`${styles.timerBox} ${secondsLeft <= 300 ? styles.timerWarning : ''}`}
      aria-live="polite"
    >
      <Clock size={16} />
      <span>{formatCountdown(secondsLeft)}</span>
    </div>
  );
});
ExamTimer.displayName = 'ExamTimer';

interface PaletteButtonProps {
  index: number;
  order: number;
  status: PaletteStatus;
  isActive: boolean;
  onSelect: (idx: number) => void;
}

const PaletteButton: React.FC<PaletteButtonProps> = React.memo(({
  index,
  order,
  status,
  isActive,
  onSelect,
}) => (
  <button
    type="button"
    onClick={() => onSelect(index)}
    className={`${styles.paletteBtn} ${styles[`status_${status}`]} ${
      isActive ? styles.paletteBtnActive : ''
    }`}
    aria-label={`Question ${order}: ${status.replace(/_/g, ' ')}`}
  >
    {order}
  </button>
));
PaletteButton.displayName = 'PaletteButton';

export const ActiveExamPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { showToast } = useToast();
  const { t } = useI18n();

  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [test, setTest] = useState<Test | null>(null);
  const [questions, setQuestions] = useState<TestQuestion[]>([]);
  const [responses, setResponses] = useState<Record<string, LocalResponseState>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [syncState, setSyncState] = useState<SyncState>('synced');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [modalSecondsLeft, setModalSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [timeWarning, setTimeWarning] = useState<string | null>(null);
  const [fullscreenLost, setFullscreenLost] = useState(false);
  const [fsSecondsLeft, setFsSecondsLeft] = useState(45);

  const pendingBufferKey = `jee_cbt_pending_${attemptId}`;
  const debounceTimerRef = useRef<number | null>(null);
  const autoSubmittedRef = useRef(false);
  const timeSpentRef = useRef<Record<string, number>>({});
  const currentQuestionIdRef = useRef<string | null>(null);

  // Load attempt, test, questions, and existing server + local responses
  useEffect(() => {
    const client = supabase;
    if (!client || !attemptId) {
      setLoading(false);
      return;
    }

    const loadExam = async () => {
      setLoading(true);
      const { data: attemptData, error: attErr } = await client
        .from('attempts')
        .select('*, test:tests(*)')
        .eq('id', attemptId)
        .single();

      if (attErr || !attemptData) {
        showToast('Attempt not found.', 'error');
        navigate('/tests', { replace: true });
        return;
      }

      const att = attemptData as Attempt & { test: Test };
      if (att.status !== 'in_progress') {
        navigate(`/results/${att.id}`, { replace: true });
        return;
      }

      setAttempt(att);
      setTest(att.test);

      const [{ data: tqData }, { data: respData }] = await Promise.all([
        client
          .from('test_questions')
          .select('*, subject:subjects(*), question:questions(*, options:question_options(*))')
          .eq('test_id', att.test_id)
          .order('question_order', { ascending: true }),
        client.from('responses').select('*').eq('attempt_id', attemptId),
      ]);

      const qList = (tqData as TestQuestion[]) ?? [];
      setQuestions(qList);

      const map: Record<string, LocalResponseState> = {};
      for (const q of qList) {
        map[q.question_id] = {
          selected_options: [],
          numerical_response: '',
          palette_status: 'not_visited',
          time_spent_seconds: 0,
          client_updated_at: new Date(0).toISOString(),
        };
      }

      for (const r of (respData as ExamResponse[]) ?? []) {
        map[r.question_id] = {
          selected_options: r.selected_options ?? [],
          numerical_response: r.numerical_response ?? '',
          palette_status: r.palette_status,
          time_spent_seconds: r.time_spent_seconds ?? 0,
          client_updated_at: r.client_updated_at,
        };
      }

      // Merge any unsynced local buffer that is newer than server data
      try {
        const rawLocal = localStorage.getItem(pendingBufferKey);
        if (rawLocal) {
          const parsed = JSON.parse(rawLocal) as Record<string, LocalResponseState>;
          for (const [qId, localVal] of Object.entries(parsed)) {
            if (
              !map[qId] ||
              new Date(localVal.client_updated_at) > new Date(map[qId].client_updated_at)
            ) {
              map[qId] = localVal;
            }
          }
        }
      } catch {
        // Ignore malformed local storage
      }

      // Seed ref-based per-question timer so ticks never re-render the page
      const seededTimes: Record<string, number> = {};
      for (const [qId, val] of Object.entries(map)) {
        seededTimes[qId] = val.time_spent_seconds ?? 0;
      }
      timeSpentRef.current = seededTimes;

      // Mark first question as not_answered if still not_visited
      if (qList.length > 0 && map[qList[0].question_id]?.palette_status === 'not_visited') {
        map[qList[0].question_id] = {
          ...map[qList[0].question_id],
          palette_status: 'not_answered',
          client_updated_at: new Date().toISOString(),
        };
      }

      setResponses(map);
      setLoading(false);
    };

    loadExam();
  }, [attemptId, navigate, pendingBufferKey, showToast]);

  const syncQuestionToServer = useCallback(
    async (questionId: string, state: LocalResponseState) => {
      if (!supabase || !attemptId) return;

      const latestTimeSpent = timeSpentRef.current[questionId] ?? state.time_spent_seconds;
      const syncedState: LocalResponseState = { ...state, time_spent_seconds: latestTimeSpent };

      if (!navigator.onLine) {
        setSyncState('offline');
        const existing = JSON.parse(localStorage.getItem(pendingBufferKey) || '{}');
        existing[questionId] = syncedState;
        localStorage.setItem(pendingBufferKey, JSON.stringify(existing));
        return;
      }

      setSyncState('syncing');
      const { error } = await supabase.rpc('upsert_attempt_response', {
        p_attempt_id: attemptId,
        p_question_id: questionId,
        p_selected_options: syncedState.selected_options,
        p_numerical_response: syncedState.numerical_response || null,
        p_palette_status: syncedState.palette_status,
        p_time_spent_seconds: syncedState.time_spent_seconds,
        p_client_updated_at: syncedState.client_updated_at,
      });

      if (error) {
        setSyncState('error');
        const existing = JSON.parse(localStorage.getItem(pendingBufferKey) || '{}');
        existing[questionId] = syncedState;
        localStorage.setItem(pendingBufferKey, JSON.stringify(existing));
      } else {
        setSyncState('synced');
        try {
          const existing = JSON.parse(localStorage.getItem(pendingBufferKey) || '{}');
          if (existing[questionId]) {
            delete existing[questionId];
            localStorage.setItem(pendingBufferKey, JSON.stringify(existing));
          }
        } catch {
          // Ignore
        }
      }
    },
    [attemptId, pendingBufferKey]
  );

  // Flush offline buffer when connection returns
  useEffect(() => {
    const flushPending = async () => {
      if (!navigator.onLine) return;
      try {
        const raw = localStorage.getItem(pendingBufferKey);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Record<string, LocalResponseState>;
        for (const [qId, st] of Object.entries(parsed)) {
          await syncQuestionToServer(qId, st);
        }
      } catch {
        // Ignore
      }
    };

    window.addEventListener('online', flushPending);
    const interval = window.setInterval(flushPending, 15000);
    return () => {
      window.removeEventListener('online', flushPending);
      window.clearInterval(interval);
    };
  }, [pendingBufferKey, syncQuestionToServer]);

  const handleFinalSubmit = useCallback(
    async (isAutoExpired = false) => {
      if (!supabase || !attemptId || submitting) return;
      setSubmitting(true);

      // Flush any buffered responses before final scoring if not expired
      try {
        const raw = localStorage.getItem(pendingBufferKey);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, LocalResponseState>;
          for (const [qId, st] of Object.entries(parsed)) {
            await syncQuestionToServer(qId, st);
          }
        }
      } catch {
        // Continue to submit
      }

      const { error } = await supabase.rpc('submit_and_score_attempt', {
        p_attempt_id: attemptId,
        p_is_auto_expired: isAutoExpired,
      });

      setSubmitting(false);

      if (error) {
        showToast(error.message, 'error');
        return;
      }

      localStorage.removeItem(pendingBufferKey);
      showToast(
        isAutoExpired
          ? 'Time expired. Examination auto-submitted.'
          : 'Examination submitted successfully.',
        'success'
      );
      navigate(`/results/${attemptId}`, { replace: true });
    },
    [attemptId, navigate, pendingBufferKey, showToast, submitting, syncQuestionToServer]
  );

  // Keep ref pointing to active question ID without restarting timers
  useEffect(() => {
    currentQuestionIdRef.current = questions[currentIndex]?.question_id ?? null;
  }, [questions, currentIndex]);

  // Ref-only per-question time tracking: zero React re-renders per second
  useEffect(() => {
    if (loading || !attempt) return;
    const timer = window.setInterval(() => {
      const qId = currentQuestionIdRef.current;
      if (qId) {
        timeSpentRef.current[qId] = (timeSpentRef.current[qId] ?? 0) + 1;
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [attempt, loading]);

  const handleTimerWarning = useCallback(
    (msg: string) => {
      setTimeWarning(msg);
      showToast(msg, 'warning');
    },
    [showToast]
  );

  const handleTimerExpire = useCallback(() => {
    if (!autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      handleFinalSubmit(true);
    }
  }, [handleFinalSubmit]);

  // Fullscreen enforcement: detect exit/missing fullscreen and give 45s to re-enter
  useEffect(() => {
    if (loading || !attempt || typeof document.documentElement.requestFullscreen !== 'function') {
      return;
    }

    const checkFullscreen = () => {
      if (!document.fullscreenElement && !autoSubmittedRef.current) {
        setFullscreenLost(true);
        setFsSecondsLeft(45);
      } else if (document.fullscreenElement) {
        setFullscreenLost(false);
        setFsSecondsLeft(45);
      }
    };

    checkFullscreen();
    document.addEventListener('fullscreenchange', checkFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', checkFullscreen);
    };
  }, [attempt, loading]);

  // Always exit fullscreen whenever leaving the active examination screen
  useEffect(() => {
    return () => {
      void exitFullscreenSafely();
    };
  }, []);

  // 45-second grace countdown when fullscreen is exited
  useEffect(() => {
    if (!fullscreenLost || loading || !attempt) return;
    const interval = window.setInterval(() => {
      setFsSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            showToast('Fullscreen was not restored within 45 seconds. Test ended.', 'error');
            handleFinalSubmit(false);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [attempt, fullscreenLost, handleFinalSubmit, loading, showToast]);

  const handleReenterFullscreen = async () => {
    try {
      if (typeof document.documentElement.requestFullscreen === 'function') {
        await document.documentElement.requestFullscreen();
      }
      if (document.fullscreenElement) {
        setFullscreenLost(false);
        setFsSecondsLeft(45);
      }
    } catch {
      showToast('Please allow fullscreen mode in your browser to continue the test.', 'error');
    }
  };

  const currentTQ = questions[currentIndex];
  const currentResp = currentTQ ? responses[currentTQ.question_id] : undefined;

  const subjects = useMemo(() => {
    const seen = new Map<string, { id: string; name: string; firstIndex: number; count: number }>();
    questions.forEach((tq, idx) => {
      const name = tq.subject?.name ?? 'General';
      const existing = seen.get(tq.subject_id);
      if (!existing) {
        seen.set(tq.subject_id, { id: tq.subject_id, name, firstIndex: idx, count: 1 });
      } else {
        existing.count += 1;
      }
    });
    return Array.from(seen.values());
  }, [questions]);

  const sectionsForActiveSubject = useMemo(() => {
    if (!currentTQ) return [];
    const seen = new Map<
      string,
      { name: string; firstIndex: number; count: number; pos: number; neg: number; qType: string }
    >();
    questions.forEach((tq, idx) => {
      if (tq.subject_id === currentTQ.subject_id) {
        const existing = seen.get(tq.section_name);
        if (!existing) {
          seen.set(tq.section_name, {
            name: tq.section_name,
            firstIndex: idx,
            count: 1,
            pos: tq.marks_positive,
            neg: tq.marks_negative,
            qType: tq.question?.question_type ?? 'mcq_single',
          });
        } else {
          existing.count += 1;
        }
      }
    });
    return Array.from(seen.values());
  }, [currentTQ, questions]);

  const activeSectionMeta = useMemo(
    () => sectionsForActiveSubject.find((s) => s.name === currentTQ?.section_name) ?? null,
    [sectionsForActiveSubject, currentTQ?.section_name]
  );

  const navigateToQuestion = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= questions.length) return;
      const targetQ = questions[nextIdx];
      setCurrentIndex(nextIdx);
      setPaletteOpen(false);

      setResponses((prev) => {
        const existing = prev[targetQ.question_id];
        if (existing && existing.palette_status === 'not_visited') {
          const updated: LocalResponseState = {
            ...existing,
            palette_status: 'not_answered',
            client_updated_at: new Date().toISOString(),
          };
          syncQuestionToServer(targetQ.question_id, updated);
          return { ...prev, [targetQ.question_id]: updated };
        }
        return prev;
      });
    },
    [questions, syncQuestionToServer]
  );

  const hasAnswer = (r: LocalResponseState | undefined, qType: string) => {
    if (!r) return false;
    return qType === 'numerical'
      ? r.numerical_response.trim().length > 0
      : r.selected_options.length > 0;
  };

  const handleOptionSelect = (label: string) => {
    if (!currentTQ || !currentResp) return;
    const qType = currentTQ.question?.question_type ?? 'mcq_single';
    const nextSelected =
      qType === 'mcq_single'
        ? [label]
        : currentResp.selected_options.includes(label)
        ? currentResp.selected_options.filter((x) => x !== label)
        : [...currentResp.selected_options, label];

    const updated: LocalResponseState = {
      ...currentResp,
      selected_options: nextSelected,
      palette_status: nextSelected.length > 0 ? 'answered' : 'not_answered',
      client_updated_at: new Date().toISOString(),
    };
    setResponses((prev) => ({ ...prev, [currentTQ.question_id]: updated }));
    syncQuestionToServer(currentTQ.question_id, updated);
  };

  const handleNumericalChange = (val: string) => {
    if (!currentTQ || !currentResp) return;
    const updated: LocalResponseState = {
      ...currentResp,
      numerical_response: val,
      palette_status: val.trim().length > 0 ? 'answered' : 'not_answered',
      client_updated_at: new Date().toISOString(),
    };
    setResponses((prev) => ({ ...prev, [currentTQ.question_id]: updated }));

    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = window.setTimeout(() => {
      syncQuestionToServer(currentTQ.question_id, updated);
    }, 450);
  };

  const handleSaveAndNext = () => {
    if (!currentTQ || !currentResp) return;
    const qType = currentTQ.question?.question_type ?? 'mcq_single';
    const answered = hasAnswer(currentResp, qType);
    const updated: LocalResponseState = {
      ...currentResp,
      palette_status: answered ? 'answered' : 'not_answered',
      client_updated_at: new Date().toISOString(),
    };
    setResponses((prev) => ({ ...prev, [currentTQ.question_id]: updated }));
    syncQuestionToServer(currentTQ.question_id, updated);
    if (currentIndex < questions.length - 1) navigateToQuestion(currentIndex + 1);
  };

  const handleMarkForReview = () => {
    if (!currentTQ || !currentResp) return;
    const qType = currentTQ.question?.question_type ?? 'mcq_single';
    const answered = hasAnswer(currentResp, qType);
    const updated: LocalResponseState = {
      ...currentResp,
      palette_status: answered ? 'answered_and_marked' : 'marked_for_review',
      client_updated_at: new Date().toISOString(),
    };
    setResponses((prev) => ({ ...prev, [currentTQ.question_id]: updated }));
    syncQuestionToServer(currentTQ.question_id, updated);
    if (currentIndex < questions.length - 1) navigateToQuestion(currentIndex + 1);
  };

  const handleClearResponse = () => {
    if (!currentTQ || !currentResp) return;
    const updated: LocalResponseState = {
      ...currentResp,
      selected_options: [],
      numerical_response: '',
      palette_status: 'not_answered',
      client_updated_at: new Date().toISOString(),
    };
    setResponses((prev) => ({ ...prev, [currentTQ.question_id]: updated }));
    syncQuestionToServer(currentTQ.question_id, updated);
  };

  const counts = useMemo(() => {
    const c = {
      not_visited: 0,
      not_answered: 0,
      answered: 0,
      marked_for_review: 0,
      answered_and_marked: 0,
    };
    for (const q of questions) {
      const st = responses[q.question_id]?.palette_status ?? 'not_visited';
      c[st]++;
    }
    return c;
  }, [questions, responses]);

  if (loading) {
    return (
      <div className="container" style={{ padding: '2rem 1rem' }}>
        <div className="card">Loading examination interface...</div>
      </div>
    );
  }

  if (!test || !currentTQ) {
    return (
      <div className="container" style={{ padding: '2rem 1rem' }}>
        <div className="alert alert-danger">No questions configured for this test.</div>
      </div>
    );
  }

  const q = currentTQ.question;

  return (
    <div className={styles.cbtShell}>
      {/* Compact NTA Examination Header */}
      <header className={styles.cbtHeader}>
        <div className={styles.headerLeft}>
          <div className={styles.headerTitle}>
            JEE Main Mock Test{' '}
            <span className={styles.headerPaperName}>• {test.title}</span>
          </div>
          <div className={styles.headerMeta}>
            Candidate: {profile?.full_name || profile?.email || 'Student'}
          </div>
        </div>

        <div className={styles.headerControls}>
          <span className={styles.syncBadge} title="Response synchronization status">
            {syncState === 'offline' ? <CloudOff size={14} /> : <Cloud size={14} />}
            <span>
              {syncState === 'synced' && t.exam.synced}
              {syncState === 'syncing' && t.exam.syncing}
              {syncState === 'offline' && t.exam.offlineBuffered}
              {syncState === 'error' && t.exam.syncError}
            </span>
          </span>

          {attempt && (
            <ExamTimer
              expiresAt={attempt.expires_at}
              totalDurationSec={(test.duration_minutes ?? 180) * 60}
              onWarning={handleTimerWarning}
              onExpire={handleTimerExpire}
            />
          )}

          <button
            type="button"
            className={styles.paletteToggleBtn}
            onClick={() => setPaletteOpen((p) => !p)}
            aria-label="Toggle question palette"
          >
            <Grid size={15} />
            <span>Palette</span>
          </button>

          <button
            type="button"
            className={styles.submitBtn}
            onClick={() => {
              if (attempt) {
                setModalSecondsLeft(
                  Math.max(0, Math.floor((new Date(attempt.expires_at).getTime() - Date.now()) / 1000))
                );
              }
              setShowSubmitModal(true);
            }}
          >
            <Send size={13} />
            <span>{t.exam.submitTest}</span>
          </button>
        </div>
      </header>

      {timeWarning && (
        <div
          role="status"
          style={{
            backgroundColor: '#FFFBEB',
            borderBottom: '1px solid #F59E0B',
            color: '#92400E',
            padding: '0.35rem 0.9rem',
            fontSize: '0.8rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <span><strong>Time Notice:</strong> {timeWarning}</span>
          <button
            type="button"
            className={styles.ntaBtn}
            style={{ minHeight: 26, padding: '0.15rem 0.5rem', fontSize: '0.74rem' }}
            onClick={() => setTimeWarning(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main 75% Question / 25% Palette Workspace */}
      <div className={styles.cbtMain}>
        <section className={styles.questionArea}>
          {/* Horizontal Subject Tabs */}
          <div className={styles.subjectBar} role="tablist" aria-label="Subjects">
            <div className={styles.tabGroup}>
              {subjects.map((subj) => {
                const isActive = currentTQ.subject_id === subj.id;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={subj.name}
                    className={`${styles.subjectTab} ${isActive ? styles.subjectTabActive : ''}`}
                    onClick={() => navigateToQuestion(subj.firstIndex)}
                  >
                    <span>{subj.name}</span>
                    <span className={styles.tabCount} aria-hidden="true">{subj.count}</span>
                  </button>
                );
              })}
            </div>

            {sectionsForActiveSubject.length > 1 && (
              <div className={styles.tabGroup}>
                <span style={{ fontSize: '0.76rem', color: '#57534E', fontWeight: 600 }}>Section:</span>
                {sectionsForActiveSubject.map((sec) => {
                  const isSecActive = currentTQ.section_name === sec.name;
                  return (
                    <button
                      key={sec.name}
                      type="button"
                      aria-label={sec.name}
                      className={`${styles.sectionTab} ${isSecActive ? styles.sectionTabActive : ''}`}
                      onClick={() => navigateToQuestion(sec.firstIndex)}
                    >
                      {sec.name} ({sec.count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section Metadata & Instructions Strip */}
          {activeSectionMeta && (
            <div className={styles.sectionBar}>
              <span>
                <strong>{currentTQ.subject?.name ?? 'Subject'} • {activeSectionMeta.name}</strong>
                {' — '}
                {activeSectionMeta.count} Question{activeSectionMeta.count === 1 ? '' : 's'}
                {' • '}
                {activeSectionMeta.qType === 'numerical'
                  ? 'Numerical Value Answer'
                  : activeSectionMeta.qType === 'mcq_multi'
                  ? 'Multiple Correct Options'
                  : 'Single Correct Option'}
              </span>
              <span>
                Marking: <strong>+{activeSectionMeta.pos}</strong> correct,{' '}
                <strong>{activeSectionMeta.neg}</strong> incorrect, <strong>0</strong> unattempted
              </span>
            </div>
          )}

          {/* Question Header */}
          <div className={styles.questionHeader}>
            <div className={styles.qHeaderLeft}>
              <strong>Question No. {currentTQ.question_order}</strong>
              <span className={styles.qTypeTag}>{currentTQ.section_name}</span>
              <span className={styles.qTypeTag}>
                {q?.question_type.replace('_', ' ').toUpperCase()}
              </span>
            </div>
            <div className={styles.qMarksInfo}>
              Marks: <span className={styles.markPos}>+{currentTQ.marks_positive}</span> /{' '}
              <span className={styles.markNeg}>{currentTQ.marks_negative}</span>
            </div>
          </div>

          {/* White Question Body */}
          <div className={styles.questionBody}>
            {q && (
              <>
                <div className={styles.questionStem}>
                  <MathText text={q.statement_en} />
                </div>

                {q.image_url && (
                  <div style={{ marginTop: '0.85rem' }}>
                    <img
                      src={q.image_url}
                      alt={`Question ${currentTQ.question_order} diagram`}
                      style={{ maxWidth: '100%', maxHeight: '340px', border: '1px solid #CECBC2', borderRadius: '3px' }}
                    />
                  </div>
                )}

                {q.question_type === 'numerical' ? (
                  <div className={styles.numInputWrap}>
                    <label
                      htmlFor="cbt-num-input"
                      style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, color: '#292524' }}
                    >
                      Enter Numerical Answer
                    </label>
                    <input
                      id="cbt-num-input"
                      type="text"
                      inputMode="decimal"
                      className={styles.numInput}
                      value={currentResp?.numerical_response ?? ''}
                      onChange={(e) => handleNumericalChange(e.target.value)}
                      placeholder="e.g. 42 or 3.14"
                    />
                  </div>
                ) : (
                  <div className={styles.optionList}>
                    {(q.options ?? [])
                      .slice()
                      .sort((a, b) => a.display_order - b.display_order)
                      .map((opt) => {
                        const isSelected =
                          currentResp?.selected_options.includes(opt.option_label) ?? false;
                        const isMulti = q.question_type === 'mcq_multi';
                        return (
                          <button
                            key={opt.option_label}
                            type="button"
                            aria-pressed={isSelected}
                            className={`${styles.optionBtn} ${isSelected ? styles.optionBtnSelected : ''}`}
                            onClick={() => handleOptionSelect(opt.option_label)}
                          >
                            <span
                              className={isMulti ? styles.checkboxSquare : styles.radioCircle}
                              aria-hidden="true"
                            />
                            <strong style={{ minWidth: '1.65rem', color: '#1A1918' }}>
                              ({opt.option_label})
                            </strong>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <MathText text={opt.option_text_en} />
                              {opt.image_url && (
                                <div style={{ marginTop: '0.4rem' }}>
                                  <img
                                    src={opt.image_url}
                                    alt={`Option ${opt.option_label}`}
                                    style={{ maxWidth: '100%', maxHeight: '140px' }}
                                  />
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Sticky Bottom Control Bar */}
          <footer className={styles.cbtFooter}>
            <div className={styles.footerGroup}>
              <button
                type="button"
                className={`${styles.ntaBtn} ${styles.ntaBtnReview}`}
                onClick={handleMarkForReview}
              >
                {t.exam.markForReview}
              </button>
              <button
                type="button"
                className={`${styles.ntaBtn} ${styles.ntaBtnClear}`}
                onClick={handleClearResponse}
              >
                {t.exam.clearResponse}
              </button>
            </div>
            <div className={styles.footerGroup}>
              <button
                type="button"
                className={styles.ntaBtn}
                disabled={currentIndex === 0}
                onClick={() => navigateToQuestion(currentIndex - 1)}
              >
                {t.exam.previousQuestion}
              </button>
              <button
                type="button"
                className={`${styles.ntaBtn} ${styles.ntaBtnSave}`}
                onClick={handleSaveAndNext}
              >
                {t.exam.saveAndNext}
              </button>
            </div>
          </footer>
        </section>

        {/* Right-Side NTA Question Palette / Mobile Drawer */}
        {paletteOpen && (
          <div className={styles.paletteBackdrop} onClick={() => setPaletteOpen(false)} />
        )}
        <aside
          className={`${styles.palettePanel} ${paletteOpen ? styles.palettePanelOpen : ''}`}
          aria-label={t.exam.questionPalette}
        >
          {/* Status Legend Box */}
          <div className={styles.paletteLegendBox}>
            <div className={styles.legendItem}>
              <span className={`${styles.legendBadge} ${styles.status_answered}`}>{counts.answered}</span>
              <span>{t.exam.answered}</span>
            </div>
            <div className={styles.legendItem}>
              <span className={`${styles.legendBadge} ${styles.status_not_answered}`}>{counts.not_answered}</span>
              <span>{t.exam.notAnswered}</span>
            </div>
            <div className={styles.legendItem}>
              <span className={`${styles.legendBadge} ${styles.status_not_visited}`}>{counts.not_visited}</span>
              <span>{t.exam.notVisited}</span>
            </div>
            <div className={styles.legendItem}>
              <span className={`${styles.legendBadge} ${styles.status_marked_for_review}`}>{counts.marked_for_review}</span>
              <span>Marked</span>
            </div>
            <div className={styles.legendItem} style={{ gridColumn: '1 / -1' }}>
              <span className={`${styles.legendBadge} ${styles.status_answered_and_marked}`}>{counts.answered_and_marked}</span>
              <span>{t.exam.answeredAndMarked}</span>
            </div>
          </div>

          {/* Blue Subject Header Strip */}
          <div className={styles.paletteSubjectHeader}>
            <span>{t.exam.questionPalette}</span>
            <button
              type="button"
              className={styles.paletteCloseMobile}
              onClick={() => setPaletteOpen(false)}
              aria-label="Close palette"
            >
              <X size={16} />
            </button>
          </div>

          {/* 5-Column Question Grid */}
          <div className={styles.paletteGridWrap}>
            <div className={styles.paletteGrid}>
              {questions.map((item, idx) => {
                const st = responses[item.question_id]?.palette_status ?? 'not_visited';
                return (
                  <PaletteButton
                    key={item.id}
                    index={idx}
                    order={item.question_order}
                    status={st}
                    isActive={idx === currentIndex}
                    onSelect={navigateToQuestion}
                  />
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Submission Confirmation Modal */}
      {showSubmitModal && (
        <div className={styles.modalBackdropNta} role="dialog" aria-modal="true">
          <div className={styles.modalDialogNta}>
            <h2 style={{ margin: '0 0 0.35rem 0', fontSize: '1.15rem', color: '#1A1918' }}>
              {t.exam.confirmSubmitTitle}
            </h2>
            <p style={{ margin: 0, fontSize: '0.86rem', color: '#57534E' }}>
              {t.exam.confirmSubmitWarning}
            </p>

            <table className={styles.modalTableNta}>
              <tbody>
                <tr>
                  <td>Remaining Time</td>
                  <td><strong className="mono">{formatCountdown(modalSecondsLeft)}</strong></td>
                </tr>
                <tr><td>Total Questions</td><td><strong>{questions.length}</strong></td></tr>
                <tr><td>Answered</td><td><strong>{counts.answered}</strong></td></tr>
                <tr><td>Answered &amp; Marked for Review</td><td><strong>{counts.answered_and_marked}</strong></td></tr>
                <tr><td>Marked for Review (Unanswered)</td><td><strong>{counts.marked_for_review}</strong></td></tr>
                <tr><td>Unanswered (Not Answered + Not Visited)</td><td><strong>{counts.not_answered + counts.not_visited}</strong></td></tr>
              </tbody>
            </table>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                className={styles.ntaBtn}
                onClick={() => setShowSubmitModal(false)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.submitBtn}
                onClick={() => handleFinalSubmit(false)}
                disabled={submitting}
              >
                {submitting ? 'Scoring on Server...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Enforcement Modal (45-second grace period) */}
      {fullscreenLost && (
        <div
          className={styles.modalBackdropNta}
          role="alertdialog"
          aria-modal="true"
          style={{ zIndex: 2000, backgroundColor: 'rgba(20, 20, 19, 0.88)' }}
        >
          <div className={styles.modalDialogNta} style={{ maxWidth: '440px', textAlign: 'center' }}>
            <h2 style={{ color: '#DC2626', margin: '0 0 0.5rem 0', fontSize: '1.15rem' }}>
              Fullscreen Mode Required
            </h2>
            <p style={{ fontSize: '0.9rem', color: '#44403C', margin: '0 0 1rem 0' }}>
              You exited fullscreen mode. You must re-enter fullscreen within{' '}
              <strong className="mono" style={{ color: '#DC2626', fontSize: '1.1rem' }}>
                {fsSecondsLeft}s
              </strong>{' '}
              or your examination will automatically end and submit.
            </p>
            <button
              type="button"
              className={styles.submitBtn}
              style={{ width: '100%', justifyContent: 'center', padding: '0.55rem 1rem' }}
              onClick={handleReenterFullscreen}
              disabled={submitting}
            >
              Re-enter Fullscreen &amp; Continue Test
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
