import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Monitor,
  BookOpen,
  BarChart3,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Clock,
  Layers,
  Bookmark,
  Play,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { MathText } from '../components/MathText';
import styles from './LandingPage.module.css';

interface PreviewQuestion {
  key: 'Maths' | 'Physics' | 'Chem';
  label: string;
  questionNo: string;
  statement: string;
  options: Array<{ label: string; text: string }>;
  correct: string;
  hint: string;
}

const PREVIEW_QUESTIONS: PreviewQuestion[] = [
  {
    key: 'Maths',
    label: 'Mathematics',
    questionNo: 'Question 12 • Single Correct',
    statement: 'Evaluate the definite integral $I = \\int_0^1 x^2\\,dx$.',
    options: [
      { label: 'A', text: '$\\frac{1}{3}$' },
      { label: 'B', text: '$\\frac{1}{2}$' },
      { label: 'C', text: '$\\frac{2}{3}$' },
      { label: 'D', text: '$1$' },
    ],
    correct: 'A',
    hint: '$\\left[\\frac{x^3}{3}\\right]_0^1 = \\frac{1}{3}$',
  },
  {
    key: 'Physics',
    label: 'Physics',
    questionNo: 'Question 5 • Single Correct',
    statement: 'A $2\\text{ kg}$ block slides down a smooth $30^\\circ$ incline ($g = 9.8\\text{ m/s}^2$). Its acceleration is?',
    options: [
      { label: 'A', text: '$2.45\\text{ m/s}^2$' },
      { label: 'B', text: '$4.9\\text{ m/s}^2$' },
      { label: 'C', text: '$8.49\\text{ m/s}^2$' },
      { label: 'D', text: '$9.8\\text{ m/s}^2$' },
    ],
    correct: 'B',
    hint: '$a = g\\sin 30^\\circ = 9.8 \\times 0.5 = 4.9\\text{ m/s}^2$',
  },
  {
    key: 'Chem',
    label: 'Chemistry',
    questionNo: 'Question 18 • Single Correct',
    statement: 'What is the pH of a $10^{-3}\\text{ M}$ aqueous $\\text{HCl}$ solution at $25^\\circ\\text{C}$?',
    options: [
      { label: 'A', text: '$1$' },
      { label: 'B', text: '$2$' },
      { label: 'C', text: '$3$' },
      { label: 'D', text: '$11$' },
    ],
    correct: 'C',
    hint: '$\\text{pH} = -\\log_{10}(10^{-3}) = 3$',
  },
];

const SPARK_HEIGHTS = [32, 48, 40, 66, 58, 78, 92];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useI18n();
  const [activeKey, setActiveKey] = useState<PreviewQuestion['key']>('Maths');
  const [selectedMap, setSelectedMap] = useState<Record<string, string>>({});

  const activeQ = PREVIEW_QUESTIONS.find((q) => q.key === activeKey) ?? PREVIEW_QUESTIONS[0];
  const chosen = selectedMap[activeQ.key];
  const isCorrect = chosen === activeQ.correct;

  return (
    <div className={styles.landing}>
      {/* Hero Section */}
      <section className={styles.heroWrap}>
        <div className={styles.heroBackdrop} aria-hidden="true">
          <div className={styles.heroGridLines} />
          <div className={styles.heroGlowLeft} />
          <div className={styles.heroGlowRight} />
        </div>

        <div className={`container ${styles.heroGrid}`}>
          <div>
            <span className={styles.eyebrow}>
              <span className={styles.liveDot} aria-hidden="true" />
              <span>JEE Main Paper 1 &bull; 100% Free CBT</span>
            </span>

            <h1 className={styles.heroTitle}>
              Practice like the{' '}
              <span className={styles.heroAccent}>real exam.</span>
            </h1>

            <p className={styles.heroLead}>
              Built for Class 11, Class 12, and drop-year JEE Main aspirants. Sit authentic
              timed mocks, drill verified PYQs, and track your real Readiness Score — zero
              distractions, zero paywalls.
            </p>

            <div className={styles.ctaRow}>
              <Link to={user ? '/dashboard' : '/register'} className={styles.primaryCta}>
                <span>{user ? 'Go to Dashboard' : 'Start Practicing Free'}</span>
                <ArrowRight size={16} />
              </Link>
              <Link to="/demo" className={styles.demoCta}>
                <Play size={15} />
                <span>Try Live Demo</span>
              </Link>
            </div>

            <div className={styles.statsStrip}>
              <div className={styles.statItem}>
                <span className={styles.statNum}>75Q</span>
                <span className={styles.statText}>Full-Length Mocks</span>
              </div>
              <div className={styles.statItem}>
                <span className={styles.statNum}>150+</span>
                <span className={styles.statText}>Chapter Drills</span>
              </div>
              <div className={styles.statItem}>
                <span className={styles.statNum}>+4 / −1</span>
                <span className={styles.statText}>NTA Marking</span>
              </div>
              <div className={styles.statItem}>
                <span className={styles.statNum}>EN / HI</span>
                <span className={styles.statText}>Bilingual UI</span>
              </div>
            </div>
          </div>

          {/* Interactive 3-Subject CBT Preview */}
          <div className={styles.previewShell}>
            <div className={styles.previewHalo} aria-hidden="true" />
            <div className={styles.previewCard} aria-label="Interactive CBT interface preview">
              <div className={styles.previewHeader}>
                <div className={styles.windowDots} aria-hidden="true">
                  <span style={{ backgroundColor: '#ef4444' }} />
                  <span style={{ backgroundColor: '#f59e0b' }} />
                  <span style={{ backgroundColor: '#10b981' }} />
                </div>

                <div className={styles.previewTabs} role="tablist" aria-label="Preview subjects">
                  {PREVIEW_QUESTIONS.map((pq) => (
                    <button
                      key={pq.key}
                      type="button"
                      role="tab"
                      aria-selected={activeKey === pq.key}
                      onClick={() => setActiveKey(pq.key)}
                      className={`${styles.previewTab} ${
                        activeKey === pq.key ? styles.previewTabActive : ''
                      }`}
                    >
                      {pq.key}
                    </button>
                  ))}
                </div>

                <span className={styles.previewTimer}>
                  <Clock size={12} />
                  02:54:18
                </span>
              </div>

              <div className={styles.previewBody}>
                <div className={styles.previewMeta}>
                  <strong style={{ color: 'var(--text-secondary)' }}>{activeQ.questionNo}</strong>
                  <span>+4 / −1</span>
                </div>

                <div className={styles.previewQuestion}>
                  <MathText text={activeQ.statement} />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.48rem' }}>
                  {activeQ.options.map((opt) => {
                    const picked = chosen === opt.label;
                    const optStateClass = picked
                      ? isCorrect
                        ? styles.previewOptionCorrect
                        : styles.previewOptionWrong
                      : '';
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() =>
                          setSelectedMap((prev) => ({ ...prev, [activeQ.key]: opt.label }))
                        }
                        className={`${styles.previewOption} ${optStateClass}`}
                      >
                        <span className={styles.previewOptionLeft}>
                          <span className={styles.optKey}>{opt.label}</span>
                          <MathText text={opt.text} />
                        </span>
                        {picked && isCorrect && <CheckCircle2 size={16} color="#10b981" />}
                        {picked && !isCorrect && <XCircle size={16} color="#ef4444" />}
                      </button>
                    );
                  })}
                </div>

                {chosen && (
                  <div
                    className={`${styles.previewFeedback} ${
                      isCorrect ? styles.feedbackOk : styles.feedbackBad
                    }`}
                  >
                    <span>
                      {isCorrect ? 'Correct! +4 marks' : 'Not quite — try another option (−1)'}
                    </span>
                    <span style={{ fontWeight: 500, opacity: 0.9 }}>
                      <MathText text={activeQ.hint} />
                    </span>
                  </div>
                )}
              </div>

              <div className={styles.previewFooter}>
                <span>Click an option to test live</span>
                <div className={styles.paletteDots}>
                  <span className={styles.paletteDot} style={{ backgroundColor: 'var(--cbt-answered-bg)', color: '#fff' }} title="Answered">1</span>
                  <span className={styles.paletteDot} style={{ backgroundColor: 'var(--cbt-not-answered-bg)', color: '#fff' }} title="Not Answered">2</span>
                  <span className={styles.paletteDot} style={{ backgroundColor: 'var(--cbt-not-visited-bg)', color: 'var(--cbt-not-visited-text)' }} title="Not Visited">3</span>
                  <span className={styles.paletteDot} style={{ backgroundColor: 'var(--cbt-marked-bg)', color: '#fff', borderRadius: '50%' }} title="Marked for Review">4</span>
                  <span className={styles.paletteDot} style={{ backgroundColor: 'var(--cbt-marked-bg)', color: '#fff', borderRadius: '50%', border: '2px solid var(--cbt-answered-bg)' }} title="Answered & Marked">5</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Features Section */}
      <section className="container">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionEyebrow}>Why Students Switch</div>
          <h2 className={styles.sectionTitle}>Built for serious JEE rankers</h2>
          <p className={styles.sectionSub}>
            Everything you need to simulate exam-day pressure, pinpoint weak chapters, and improve every week.
          </p>
        </div>

        <div className={styles.bentoGrid}>
          <div className={`${styles.bentoCard} ${styles.bentoWide}`}>
            <span className={`${styles.bentoIcon} ${styles.iconBlue}`}>
              <BarChart3 size={19} />
            </span>
            <h3 style={{ margin: 0 }}>Server-Verified Analytics &amp; Score Trend</h3>
            <p style={{ fontSize: '0.9rem', margin: 0 }}>
              Every mock test is scored atomically in PostgreSQL. Get instant subject-wise
              accuracy, estimated percentile, weak-topic radar, and printable PDF report cards.
            </p>
            <div className={styles.miniBars} aria-hidden="true">
              {SPARK_HEIGHTS.map((h, i) => (
                <span key={i} style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>

          <div className={`${styles.bentoCard} ${styles.bentoNarrow}`}>
            <span className={`${styles.bentoIcon} ${styles.iconGreen}`}>
              <Monitor size={19} />
            </span>
            <h3 style={{ margin: 0 }}>Authentic NTA CBT Terminal</h3>
            <p style={{ fontSize: '0.9rem', margin: 0 }}>
              Distraction-free fullscreen mode with the 5-state palette, server-locked timer,
              offline autosave buffer, and clear-response controls.
            </p>
            <div className={styles.chipRow}>
              <span className={styles.miniChip}>5-State Palette</span>
              <span className={styles.miniChip}>Offline Autosave</span>
              <span className={styles.miniChip}>PDF Reports</span>
            </div>
          </div>

          <div className={`${styles.bentoCard} ${styles.bentoHalf}`}>
            <span className={`${styles.bentoIcon} ${styles.iconViolet}`}>
              <ShieldCheck size={19} />
            </span>
            <h3 style={{ margin: 0 }}>Tamper-Proof Security &amp; Auditability</h3>
            <p style={{ fontSize: '0.9rem', margin: 0 }}>
              Row-level security isolates every student’s attempts, answer keys never touch the
              browser during live exams, and the audit log is strictly insert-only.
            </p>
          </div>

          <div className={`${styles.bentoCard} ${styles.bentoHalf}`}>
            <span className={`${styles.bentoIcon} ${styles.iconAmber}`}>
              <CheckCircle2 size={19} />
            </span>
            <h3 style={{ margin: 0 }}>Verified PYQs &amp; Clear Sources</h3>
            <p style={{ fontSize: '0.9rem', margin: 0 }}>
              Every previous-year question carries its year, session, shift, and verification
              badge — with crisp KaTeX math rendering across Physics, Chemistry, and Maths.
            </p>
          </div>
        </div>
      </section>

      {/* Four Practice Modes */}
      <section className="container">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionEyebrow}>Study Workflow</div>
          <h2 className={styles.sectionTitle}>Four focused practice modes</h2>
        </div>

        <div className={styles.modesGrid}>
          <Link to="/tests" className={styles.modeCard}>
            <div className={styles.modeTop}>
              <span className={`${styles.bentoIcon} ${styles.iconBlue}`} style={{ width: 34, height: 34 }}>
                <Clock size={16} />
              </span>
              <span className={styles.modeIndex}>01</span>
            </div>
            <strong className={styles.modeCardTitle}>Full-Length Mocks</strong>
            <p className={styles.modeCardDesc}>
              180-minute timed simulations with Physics, Chemistry, and Mathematics sections.
            </p>
            <span className={styles.modeCardAction}>
              Start mode <ArrowRight size={14} />
            </span>
          </Link>

          <Link to="/pyqs" className={styles.modeCard}>
            <div className={styles.modeTop}>
              <span className={`${styles.bentoIcon} ${styles.iconGreen}`} style={{ width: 34, height: 34 }}>
                <BookOpen size={16} />
              </span>
              <span className={styles.modeIndex}>02</span>
            </div>
            <strong className={styles.modeCardTitle}>Shift-wise PYQs</strong>
            <p className={styles.modeCardDesc}>
              Filter by exam year, session, and shift with verification status badges.
            </p>
            <span className={styles.modeCardAction}>
              Start mode <ArrowRight size={14} />
            </span>
          </Link>

          <Link to="/practice/subject" className={styles.modeCard}>
            <div className={styles.modeTop}>
              <span className={`${styles.bentoIcon} ${styles.iconViolet}`} style={{ width: 34, height: 34 }}>
                <Layers size={16} />
              </span>
              <span className={styles.modeIndex}>03</span>
            </div>
            <strong className={styles.modeCardTitle}>Chapter Drills</strong>
            <p className={styles.modeCardDesc}>
              Practice one question at a time with instant solutions and topic mastery tracking.
            </p>
            <span className={styles.modeCardAction}>
              Start mode <ArrowRight size={14} />
            </span>
          </Link>

          <Link to="/bookmarks" className={styles.modeCard}>
            <div className={styles.modeTop}>
              <span className={`${styles.bentoIcon} ${styles.iconAmber}`} style={{ width: 34, height: 34 }}>
                <Bookmark size={16} />
              </span>
              <span className={styles.modeIndex}>04</span>
            </div>
            <strong className={styles.modeCardTitle}>Revision Queue</strong>
            <p className={styles.modeCardDesc}>
              Bookmark tricky problems and clear your weak-question backlog before exam day.
            </p>
            <span className={styles.modeCardAction}>
              Start mode <ArrowRight size={14} />
            </span>
          </Link>
        </div>
      </section>

      {/* Bottom High-Conversion CTA */}
      <section className="container">
        <div className={styles.bottomCta}>
          <span className={styles.eyebrow} style={{ marginBottom: 0 }}>
            <Sparkles size={13} />
            <span>No credit card. No coaching lock-in.</span>
          </span>
          <h2 className={styles.bottomCtaTitle}>
            Stop guessing your score. Sit a real CBT mock today.
          </h2>
          <p className={styles.bottomCtaSub}>
            Try the 6-question instant demo in 60 seconds, or create your free account to unlock
            every mock test and analytics chart.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'center' }}>
            <Link to={user ? '/dashboard' : '/register'} className={styles.primaryCta}>
              <span>{user ? 'Open Dashboard' : 'Create Free Account'}</span>
              <ArrowRight size={16} />
            </Link>
            <Link to="/demo" className={styles.demoCta}>
              <Play size={15} />
              <span>Try Live Demo</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={`container ${styles.footer}`}>
        <div>
          <strong>{t.brand.name}</strong> — Free JEE Main Paper 1 Practice Platform.{' '}
          <span style={{ fontSize: '0.78rem', opacity: 0.8 }}>{t.brand.disclaimer}</span>
        </div>
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
          <Link to="/percentile-calculator">Percentile Calculator</Link>
          <Link to="/demo">Live Demo</Link>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms">Terms &amp; Conditions</Link>
          <a href="mailto:support@jeecbt.example.com">Contact</a>
        </div>
      </footer>
    </div>
  );
};
