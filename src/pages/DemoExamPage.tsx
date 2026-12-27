import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  MinusCircle,
  RotateCcw,
  ArrowRight,
  Printer,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Share2,
} from 'lucide-react';
import { MathText } from '../components/MathText';
import styles from './DemoExamPage.module.css';

interface DemoQuestion {
  id: string;
  subject: 'Physics' | 'Chemistry' | 'Mathematics';
  type: 'mcq_single' | 'numerical';
  topic: string;
  statement: string;
  options?: Array<{ label: string; text: string }>;
  correctOption?: string;
  correctNumerical?: number;
  solution: string;
}

const DEMO_DURATION_SECONDS = 10 * 60;

const DEMO_QUESTIONS: DemoQuestion[] = [
  {
    id: 'demo-phy-1',
    subject: 'Physics',
    type: 'mcq_single',
    topic: 'Laws of Motion',
    statement:
      'A $2\\text{ kg}$ block starts from rest and slides down a smooth incline of angle $30^\\circ$. Taking $g = 9.8\\text{ m/s}^2$, what is its acceleration down the plane?',
    options: [
      { label: 'A', text: '$2.45\\text{ m/s}^2$' },
      { label: 'B', text: '$4.9\\text{ m/s}^2$' },
      { label: 'C', text: '$8.49\\text{ m/s}^2$' },
      { label: 'D', text: '$9.8\\text{ m/s}^2$' },
    ],
    correctOption: 'B',
    solution:
      'On a frictionless incline, $a = g\\sin\\theta = 9.8 \\times \\sin 30^\\circ = 9.8 \\times \\frac{1}{2} = 4.9\\text{ m/s}^2$.',
  },
  {
    id: 'demo-phy-2',
    subject: 'Physics',
    type: 'numerical',
    topic: 'Electrostatics & Capacitance',
    statement:
      'A capacitor of capacitance $4\\,\\mu\\text{F}$ is charged to a potential difference of $100\\text{ V}$. Find the energy stored in the capacitor in millijoules ($\\text{mJ}$).',
    correctNumerical: 20,
    solution:
      'Energy stored is $U = \\frac{1}{2}CV^2 = \\frac{1}{2} \\times (4 \\times 10^{-6}) \\times (100)^2 = 0.02\\text{ J} = 20\\text{ mJ}$.',
  },
  {
    id: 'demo-chem-1',
    subject: 'Chemistry',
    type: 'mcq_single',
    topic: 'Ionic Equilibrium',
    statement:
      'What is the pH of a $10^{-3}\\text{ M}$ aqueous solution of $\\text{HCl}$ at $25^\\circ\\text{C}$?',
    options: [
      { label: 'A', text: '$1$' },
      { label: 'B', text: '$2$' },
      { label: 'C', text: '$3$' },
      { label: 'D', text: '$11$' },
    ],
    correctOption: 'C',
    solution:
      'Since $\\text{HCl}$ is a strong acid, $[\\text{H}^+] = 10^{-3}\\text{ M}$. Therefore, $\\text{pH} = -\\log_{10}(10^{-3}) = 3$.',
  },
  {
    id: 'demo-chem-2',
    subject: 'Chemistry',
    type: 'numerical',
    topic: 'Chemical Bonding',
    statement:
      'How many sigma ($\\sigma$) bonds are present in a single molecule of benzene ($\\text{C}_6\\text{H}_6$)?',
    correctNumerical: 12,
    solution:
      'Benzene has $6$ $\\text{C–C}$ $\\sigma$ bonds around the ring and $6$ $\\text{C–H}$ $\\sigma$ bonds, giving $6 + 6 = 12$ $\\sigma$ bonds in total.',
  },
  {
    id: 'demo-math-1',
    subject: 'Mathematics',
    type: 'mcq_single',
    topic: 'Definite Integrals',
    statement: 'Evaluate the definite integral $I = \\int_0^1 x^2\\,dx$.',
    options: [
      { label: 'A', text: '$\\frac{1}{3}$' },
      { label: 'B', text: '$\\frac{1}{2}$' },
      { label: 'C', text: '$\\frac{2}{3}$' },
      { label: 'D', text: '$1$' },
    ],
    correctOption: 'A',
    solution:
      'Integrating term-by-term: $I = \\left[\\frac{x^3}{3}\\right]_0^1 = \\frac{1}{3} - 0 = \\frac{1}{3}$.',
  },
  {
    id: 'demo-math-2',
    subject: 'Mathematics',
    type: 'numerical',
    topic: 'Quadratic Equations',
    statement:
      'If $\\alpha$ and $\\beta$ are the roots of $x^2 - 7x + 10 = 0$, find the value of $\\alpha^2 + \\beta^2$.',
    correctNumerical: 29,
    solution:
      'By Vieta’s formulas, $\\alpha + \\beta = 7$ and $\\alpha\\beta = 10$. Thus $\\alpha^2 + \\beta^2 = (\\alpha+\\beta)^2 - 2\\alpha\\beta = 49 - 20 = 29$.',
  },
];

const SUBJECTS: Array<DemoQuestion['subject']> = ['Physics', 'Chemistry', 'Mathematics'];

function formatTimer(seconds: number): string {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function isAnswered(val: string | undefined): boolean {
  return Boolean(val && val.trim().length > 0);
}

function evaluateQuestion(q: DemoQuestion, answer: string | undefined): 'correct' | 'incorrect' | 'unattempted' {
  if (!isAnswered(answer)) return 'unattempted';
  if (q.type === 'mcq_single') {
    return answer === q.correctOption ? 'correct' : 'incorrect';
  }
  const num = Number(answer?.trim());
  if (!Number.isFinite(num) || q.correctNumerical === undefined) return 'incorrect';
  return Math.abs(num - q.correctNumerical) < 1e-6 ? 'correct' : 'incorrect';
}

export const DemoExamPage: React.FC = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [visited, setVisited] = useState<Set<string>>(() => new Set([DEMO_QUESTIONS[0].id]));
  const [marked, setMarked] = useState<Set<string>>(() => new Set());
  const [timeLeft, setTimeLeft] = useState(DEMO_DURATION_SECONDS);
  const [submitted, setSubmitted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [fsExits, setFsExits] = useState(0);

  const current = DEMO_QUESTIONS[currentIndex];

  const handleSubmit = useCallback(() => {
    setSubmitted(true);
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (submitted) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [submitted, handleSubmit]);

  useEffect(() => {
    if (submitted) return;
    const onVisibility = () => {
      if (document.hidden) {
        setTabSwitches((prev) => prev + 1);
      }
    };
    const onFsChange = () => {
      const nowFs = Boolean(document.fullscreenElement);
      setIsFullscreen((prevFs) => {
        if (prevFs && !nowFs) setFsExits((c) => c + 1);
        return nowFs;
      });
    };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [submitted]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen is blocked by browser
    }
  };

  const goToIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(DEMO_QUESTIONS.length - 1, idx));
    setCurrentIndex(clamped);
    setVisited((prev) => {
      const next = new Set(prev);
      next.add(DEMO_QUESTIONS[clamped].id);
      return next;
    });
  };

  const handleToggleMark = () => {
    setMarked((prev) => {
      const next = new Set(prev);
      if (next.has(current.id)) next.delete(current.id);
      else next.add(current.id);
      return next;
    });
  };

  const handleClear = () => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[current.id];
      return next;
    });
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setAnswers({});
    setVisited(new Set([DEMO_QUESTIONS[0].id]));
    setMarked(new Set());
    setTimeLeft(DEMO_DURATION_SECONDS);
    setSubmitted(false);
    setTabSwitches(0);
    setFsExits(0);
  };

  const summary = useMemo(() => {
    let score = 0;
    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    const bySubject: Record<DemoQuestion['subject'], { score: number; max: number; correct: number; total: number }> = {
      Physics: { score: 0, max: 0, correct: 0, total: 0 },
      Chemistry: { score: 0, max: 0, correct: 0, total: 0 },
      Mathematics: { score: 0, max: 0, correct: 0, total: 0 },
    };

    for (const q of DEMO_QUESTIONS) {
      const outcome = evaluateQuestion(q, answers[q.id]);
      bySubject[q.subject].max += 4;
      bySubject[q.subject].total += 1;
      if (outcome === 'correct') {
        score += 4;
        correct += 1;
        bySubject[q.subject].score += 4;
        bySubject[q.subject].correct += 1;
      } else if (outcome === 'incorrect') {
        score -= 1;
        incorrect += 1;
        bySubject[q.subject].score -= 1;
      } else {
        unattempted += 1;
      }
    }

    const attempted = correct + incorrect;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    return {
      score,
      maxMarks: DEMO_QUESTIONS.length * 4,
      correct,
      incorrect,
      unattempted,
      accuracy,
      bySubject,
      timeSpent: DEMO_DURATION_SECONDS - timeLeft,
    };
  }, [answers, timeLeft]);

  const getPaletteClass = (q: DemoQuestion): string => {
    const ans = isAnswered(answers[q.id]);
    const isMk = marked.has(q.id);
    if (ans && isMk) return styles.pAnsweredMarked;
    if (isMk) return styles.pMarked;
    if (ans) return styles.pAnswered;
    if (visited.has(q.id)) return styles.pNotAnswered;
    return styles.pNotVisited;
  };

  if (submitted) {
    const totalFlags = tabSwitches + fsExits;
    const demoUrl = typeof window !== 'undefined' ? `${window.location.origin}/demo` : '/demo';
    const challengeMsg = `I scored ${summary.score}/${summary.maxMarks} (${summary.accuracy}% accuracy) on the Easy Learns JEE Main Mini CBT! Can you beat my score? ${demoUrl}`;
    const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(challengeMsg)}`;

    return (
      <div className={styles.shell}>
        <header className={`${styles.topbar} ${styles.noPrint}`}>
          <div className={styles.brandGroup}>
            <span className="badge badge-info">Live Demo Report</span>
            <span className={styles.brandTitle}>Easy Learns Mini CBT</span>
          </div>
          <div className={styles.topRight}>
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              <Share2 size={14} />
              <span>Challenge Friend</span>
            </a>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
              <Printer size={14} />
              <span>Print / PDF</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleRestart}>
              <RotateCcw size={14} />
              <span>Retry</span>
            </button>
            <Link to="/register" className="btn btn-primary btn-sm">
              <span>Unlock Full 75Q Mocks</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </header>

        <main className={styles.reportWrap}>
          <div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
              <span className="badge badge-success">Instant Evaluation (+4 / −1)</span>
              <span className={`badge ${totalFlags === 0 ? 'badge-info' : 'badge-warning'}`}>
                Integrity: {totalFlags === 0 ? 'Clean' : `${totalFlags} event${totalFlags > 1 ? 's' : ''}`}
              </span>
            </div>
            <h1 style={{ margin: 0 }}>Demo Exam Result Report</h1>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem' }}>
              Time spent: {formatTimer(summary.timeSpent)} • Tab switches: {tabSwitches} • Fullscreen exits: {fsExits}
            </p>
          </div>

          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Total Score</span>
              <span className={styles.statValue}>
                {summary.score} / {summary.maxMarks}
              </span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Accuracy</span>
              <span className={styles.statValue}>{summary.accuracy}%</span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Correct / Incorrect</span>
              <span className={styles.statValue}>
                {summary.correct} / {summary.incorrect}
              </span>
            </div>
            <div className={styles.statCard}>
              <span className={styles.statLabel}>Unattempted</span>
              <span className={styles.statValue}>{summary.unattempted}</span>
            </div>
          </div>

          <div className="card">
            <h2 style={{ fontSize: '1rem', marginBottom: '0.85rem' }}>Subject Breakdown</h2>
            <div className="grid-3">
              {SUBJECTS.map((sub) => {
                const s = summary.bySubject[sub];
                const pct = Math.max(0, Math.round((s.score / s.max) * 100));
                return (
                  <div
                    key={sub}
                    style={{
                      padding: '0.85rem',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <strong>{sub}</strong>
                      <span className="tabular-nums" style={{ fontWeight: 600 }}>
                        {s.score}/{s.max}
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 999, background: 'var(--bg-muted)', overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${pct}%`,
                          background: 'var(--accent-primary)',
                          transition: 'width 260ms var(--ease-snappy)',
                        }}
                      />
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                      {s.correct} of {s.total} correct
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <h2 style={{ fontSize: '1.05rem', margin: 0 }}>Solutions &amp; Review</h2>
            {DEMO_QUESTIONS.map((q, i) => {
              const outcome = evaluateQuestion(q, answers[q.id]);
              return (
                <div key={q.id} className={styles.reviewCard}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                      <strong>Q{i + 1}</strong>
                      <span className="badge badge-neutral">{q.subject}</span>
                      <span className="badge badge-neutral">{q.topic}</span>
                    </div>
                    {outcome === 'correct' ? (
                      <span className="badge badge-success">
                        <CheckCircle2 size={12} /> Correct (+4)
                      </span>
                    ) : outcome === 'incorrect' ? (
                      <span className="badge badge-danger">
                        <XCircle size={12} /> Incorrect (−1)
                      </span>
                    ) : (
                      <span className="badge badge-neutral">
                        <MinusCircle size={12} /> Unattempted (0)
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.94rem' }}>
                    <MathText text={q.statement} />
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <strong>Your answer:</strong> {answers[q.id] || '—'} &nbsp;&bull;&nbsp;{' '}
                    <strong>Correct answer:</strong>{' '}
                    {q.type === 'mcq_single' ? `Option ${q.correctOption}` : q.correctNumerical}
                  </div>
                  <div className={styles.solutionBox}>
                    <strong style={{ display: 'block', marginBottom: '0.2rem' }}>Solution</strong>
                    <MathText text={q.solution} />
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className={`card ${styles.noPrint}`}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div>
              <h3 style={{ margin: 0 }}>Ready for full-length 75-question mocks?</h3>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.86rem' }}>
                Create a free student account to save progress, track Exam Readiness Score, and access all PYQs.
              </p>
            </div>
            <Link to="/register" className="btn btn-primary">
              <span>Create Free Account</span>
              <ArrowRight size={15} />
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.brandGroup}>
          <Link to="/" className="btn btn-ghost btn-sm" aria-label="Back to home">
            <ChevronLeft size={16} />
          </Link>
          <span className="badge badge-info">No-Login Demo</span>
          <span className={styles.brandTitle}>JEE Main Mini CBT (6 Qs)</span>
        </div>

        <div className={styles.topRight}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
          <div className={`${styles.timerPill} ${timeLeft <= 60 ? styles.timerUrgent : ''}`}>
            <Clock size={14} />
            <span>{formatTimer(timeLeft)}</span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSubmit}>
            Submit Demo
          </button>
        </div>
      </header>

      <div className={styles.workspace}>
        <div>
          <div className={styles.subjectTabs} role="tablist" aria-label="Subjects">
            {SUBJECTS.map((sub) => {
              const firstIdx = DEMO_QUESTIONS.findIndex((q) => q.subject === sub);
              const isActive = current.subject === sub;
              return (
                <button
                  key={sub}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`${styles.subjectTab} ${isActive ? styles.subjectTabActive : ''}`}
                  onClick={() => goToIndex(firstIdx)}
                >
                  {sub}
                </button>
              );
            })}
          </div>

          <section className={styles.questionCard}>
            <div className={styles.qHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <strong>Question {currentIndex + 1} of {DEMO_QUESTIONS.length}</strong>
                <span className="badge badge-neutral">
                  {current.type === 'mcq_single' ? 'Single Correct MCQ' : 'Numerical Value'}
                </span>
                <span className="badge badge-info">{current.topic}</span>
              </div>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                Marks: +4 / −1
              </span>
            </div>

            <div className={styles.qBody}>
              <div className={styles.qText}>
                <MathText text={current.statement} />
              </div>

              {current.type === 'mcq_single' && current.options ? (
                <div className={styles.optionsList}>
                  {current.options.map((opt) => {
                    const selected = answers[current.id] === opt.label;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        className={`${styles.optionBtn} ${selected ? styles.optionSelected : ''}`}
                        onClick={() => setAnswers((prev) => ({ ...prev, [current.id]: opt.label }))}
                      >
                        <span className={styles.optionBadge}>{opt.label}</span>
                        <MathText text={opt.text} />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div style={{ maxWidth: 260 }}>
                  <label htmlFor="demo-numerical" className="form-label">
                    Enter your numerical answer
                  </label>
                  <input
                    id="demo-numerical"
                    type="number"
                    step="any"
                    className="form-input"
                    placeholder="Type integer or decimal..."
                    value={answers[current.id] ?? ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [current.id]: e.target.value }))}
                  />
                </div>
              )}
            </div>

            <div className={styles.qFooter}>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleToggleMark}>
                  <Bookmark size={14} />
                  <span>{marked.has(current.id) ? 'Unmark Review' : 'Mark for Review'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleClear}
                  disabled={!isAnswered(answers[current.id])}
                >
                  Clear Response
                </button>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => goToIndex(currentIndex - 1)}
                  disabled={currentIndex === 0}
                >
                  <ChevronLeft size={14} />
                  <span>Prev</span>
                </button>
                {currentIndex < DEMO_QUESTIONS.length - 1 ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => goToIndex(currentIndex + 1)}
                  >
                    <span>Save &amp; Next</span>
                    <ChevronRight size={14} />
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleSubmit}>
                    Submit Demo
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>

        <aside className={styles.paletteCard} aria-label="Question palette">
          <div>
            <h2 style={{ fontSize: '0.94rem', margin: '0 0 0.2rem' }}>Question Palette</h2>
            <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              Authentic 5-state NTA exam tracker
            </p>
          </div>

          <div className={styles.paletteGrid}>
            {DEMO_QUESTIONS.map((q, idx) => (
              <button
                key={q.id}
                type="button"
                className={`${styles.paletteBtn} ${getPaletteClass(q)} ${
                  idx === currentIndex ? styles.paletteBtnActive : ''
                }`}
                onClick={() => goToIndex(idx)}
                aria-label={`Go to question ${idx + 1}`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <div className={styles.legendGrid}>
            <span className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: 'var(--cbt-answered-bg)' }} />
              Answered
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: 'var(--cbt-not-answered-bg)' }} />
              Not Answered
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: 'var(--cbt-marked-bg)' }} />
              Marked
            </span>
            <span className={styles.legendItem}>
              <span className={styles.legendDot} style={{ background: 'var(--cbt-not-visited-bg)' }} />
              Not Visited
            </span>
          </div>

          <div className={styles.integrityBar}>
            {tabSwitches + fsExits === 0 ? (
              <ShieldCheck size={15} color="var(--status-success)" style={{ flexShrink: 0 }} />
            ) : (
              <AlertTriangle size={15} color="var(--status-warning)" style={{ flexShrink: 0 }} />
            )}
            <span>
              Integrity log: {tabSwitches} tab switch{tabSwitches === 1 ? '' : 'es'} &middot; {fsExits} FS exit{fsExits === 1 ? '' : 's'}
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
};
