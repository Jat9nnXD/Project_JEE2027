import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Monitor,
  BarChart3,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Clock,
  Play,
  Calculator,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { MathText } from '../components/MathText';
import heroEditorial from '../assets/hero-editorial.jpg';
import styles from './LandingPage.module.css';

interface PreviewQuestion {
  key: 'Maths' | 'Physics' | 'Chem';
  dotColor: string;
  questionNo: string;
  statement: string;
  options: Array<{ label: string; text: string }>;
  correct: string;
  hint: string;
}

const PREVIEW_QUESTIONS: PreviewQuestion[] = [
  {
    key: 'Maths',
    dotColor: 'var(--subj-maths)',
    questionNo: 'Question 12 · Single correct',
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
    dotColor: 'var(--subj-physics)',
    questionNo: 'Question 5 · Single correct',
    statement: 'A $2\\text{ kg}$ block slides down a smooth $30^\\circ$ incline ($g = 9.8\\text{ m/s}^2$). Find its acceleration',
    options: [
      { label: 'A', text: '$2.45\\text{ m/s}^2$' },
      { label: 'B', text: '$4.9\\text{ m/s}^2$' },
      { label: 'C', text: '$8.49\\text{ m/s}^2$' },
      { label: 'D', text: '$9.8\\text{ m/s}^2$' },
    ],
    correct: 'B',
    hint: '$a = g\\sin 30^\\circ = 4.9\\text{ m/s}^2$',
  },
  {
    key: 'Chem',
    dotColor: 'var(--subj-chemistry)',
    questionNo: 'Question 18 · Single correct',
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

const SUBJECT_TRACKS = [
  {
    name: 'Physics',
    badge: '100 marks · 25 Qs',
    desc: 'Mechanics, Electrostatics, Optics, and Modern Physics drills with KaTeX derivations.',
    color: 'var(--subj-physics)',
    bg: 'var(--subj-physics-bg)',
    to: '/practice/subject',
  },
  {
    name: 'Chemistry',
    badge: '100 marks · 25 Qs',
    desc: 'Physical numericals, Organic mechanisms, and Inorganic NCERT-aligned practice.',
    color: 'var(--subj-chemistry)',
    bg: 'var(--subj-chemistry-bg)',
    to: '/practice/subject',
  },
  {
    name: 'Mathematics',
    badge: '100 marks · 25 Qs',
    desc: 'Calculus, Coordinate Geometry, Algebra, and Matrices timed for exam speed.',
    color: 'var(--subj-maths)',
    bg: 'var(--subj-maths-bg)',
    to: '/practice/subject',
  },
];

const SPARK_HEIGHTS = [32, 48, 40, 64, 56, 76, 92];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useI18n();
  const [activeKey, setActiveKey] = useState<PreviewQuestion['key']>('Physics');
  const [selectedMap, setSelectedMap] = useState<Record<string, string>>({});

  const activeQ = PREVIEW_QUESTIONS.find((q) => q.key === activeKey) ?? PREVIEW_QUESTIONS[0];
  const chosen = selectedMap[activeQ.key];
  const isCorrect = chosen === activeQ.correct;

  return (
    <div className={styles.landing}>
      {/* Editorial Scene Hero */}
      <section className={styles.heroWrap}>
        <img
          src={heroEditorial}
          alt=""
          aria-hidden="true"
          className={styles.heroBgImg}
        />
        <div className={styles.heroScrim} aria-hidden="true" />

        <div className={`container ${styles.heroInner}`}>
          <div>
            <div className={styles.heroKicker}>JEE Main Paper 1 · Free CBT platform</div>

            <h1 className={styles.heroTitle}>Practice like the real exam</h1>

            <p className={styles.heroLead}>
              Built for Class 11, Class 12, and drop-year JEE Main aspirants. Sit timed mocks,
              drill verified PYQs, and review server-scored reports without ads or paywalls.
            </p>

            <div className={styles.ctaRow}>
              <Link
                to={user ? '/dashboard' : '/register'}
                className="btn btn-primary"
                style={{ height: 44, padding: '0 20px' }}
              >
                <span>{user ? 'Go to dashboard' : 'Start practicing'}</span>
                <ArrowRight size={16} strokeWidth={1.5} />
              </Link>
              <Link
                to="/demo"
                className="btn btn-secondary"
                style={{ height: 44, padding: '0 20px' }}
              >
                <Play size={15} strokeWidth={1.5} />
                <span>Try live demo</span>
              </Link>
            </div>

            <div className={styles.statsStrip}>
              <div className={styles.statItem}>
                <span className={styles.statNum}>75Q</span>
                <span className={styles.statText}>Full-length mocks</span>
              </div>
              <div className={styles.statItem}>
                <span className={styles.statNum}>150+</span>
                <span className={styles.statText}>Chapter drills</span>
              </div>
              <div className={styles.statItem}>
                <span className={styles.statNum}>+4 / −1</span>
                <span className={styles.statText}>NTA marking</span>
              </div>
              <div className={styles.statItem}>
                <span className={styles.statNum}>EN / HI</span>
                <span className={styles.statText}>Bilingual UI</span>
              </div>
            </div>
          </div>

          {/* Interactive 3-subject CBT Preview */}
          <div className={styles.previewCard} aria-label="Interactive CBT interface preview">
            <div className={styles.previewHeader}>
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
                    <span
                      className={styles.tabDot}
                      style={{ backgroundColor: pq.dotColor }}
                      aria-hidden="true"
                    />
                    {pq.key}
                  </button>
                ))}
              </div>

              <span className={styles.previewTimer}>
                <Clock size={14} strokeWidth={1.5} />
                02:54:18
              </span>
            </div>

            <div className={styles.previewBody}>
              <div className={styles.previewMeta}>
                <span>{activeQ.questionNo}</span>
                <span className="mono">+4 / −1</span>
              </div>

              <div className={styles.previewQuestion}>
                <MathText text={activeQ.statement} />
              </div>

              <div className={styles.previewOptions}>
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
                      {picked && isCorrect && <CheckCircle2 size={16} strokeWidth={1.5} />}
                      {picked && !isCorrect && <XCircle size={16} strokeWidth={1.5} />}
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
                  <span>{isCorrect ? 'Correct · +4 marks' : 'Incorrect · −1 mark'}</span>
                  <MathText text={activeQ.hint} />
                </div>
              )}
            </div>

            <div className={styles.previewFooter}>
              <span>Select an option to check</span>
              <div className={styles.paletteDots}>
                <span className={styles.paletteDot} style={{ backgroundColor: 'var(--cbt-answered-bg)', color: '#fff' }} title="Answered">1</span>
                <span className={styles.paletteDot} style={{ backgroundColor: 'var(--cbt-not-answered-bg)', color: '#fff' }} title="Not answered">2</span>
                <span className={styles.paletteDot} style={{ backgroundColor: 'var(--cbt-not-visited-bg)', color: 'var(--cbt-not-visited-text)' }} title="Not visited">3</span>
                <span className={styles.paletteDot} style={{ backgroundColor: 'var(--cbt-marked-bg)', color: '#fff', borderRadius: '50%' }} title="Marked for review">4</span>
                <span className={styles.paletteDot} style={{ backgroundColor: 'var(--cbt-marked-bg)', color: '#fff', borderRadius: '50%', border: '2px solid var(--cbt-answered-bg)' }} title="Answered and marked">5</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Color-Coded Subject Tracks */}
      <section className="container">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Three subjects, one clear desk</h2>
          <p className={styles.sectionSub}>
            Every subject carries its own color across mocks, drills, and analytics so you spot strengths in a glance.
          </p>
        </div>

        <div className={styles.subjectStrip}>
          {SUBJECT_TRACKS.map((sub) => (
            <Link
              key={sub.name}
              to={sub.to}
              className={styles.subjectCard}
              style={{ borderTopColor: sub.color }}
            >
              <div className={styles.subjectHeader}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600 }}>{sub.name}</h3>
                <span
                  className={styles.subjectPill}
                  style={{ backgroundColor: sub.bg, color: sub.color }}
                >
                  {sub.badge}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                {sub.desc}
              </p>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: '0.8125rem',
                  fontWeight: 500,
                  color: sub.color,
                  marginTop: 4,
                }}
              >
                Practice {sub.name} <ArrowRight size={14} strokeWidth={1.5} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Core Features */}
      <section className="container">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Built around exam-day discipline</h2>
          <p className={styles.sectionSub}>
            Every workflow stays focused on scoring accuracy, timing, and clear revision targets.
          </p>
        </div>

        <div className={styles.featureGrid}>
          <div className={`${styles.featureCard} ${styles.span7}`}>
            <span className={styles.featureIcon}>
              <BarChart3 size={18} strokeWidth={1.5} />
            </span>
            <h3 className={styles.featureTitle}>Server-verified analytics and score trend</h3>
            <p className={styles.featureDesc}>
              Every mock test is scored atomically in PostgreSQL. Review subject-wise accuracy,
              estimated percentile bands, weak topics, and printable PDF reports.
            </p>
            <div className={styles.miniBars} aria-hidden="true">
              {SPARK_HEIGHTS.map((h, i) => (
                <span key={i} style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>

          <div className={`${styles.featureCard} ${styles.span5}`}>
            <span className={styles.featureIcon} style={{ backgroundColor: 'var(--subj-chemistry-bg)', color: 'var(--subj-chemistry)' }}>
              <Monitor size={18} strokeWidth={1.5} />
            </span>
            <h3 className={styles.featureTitle}>NTA-style CBT terminal</h3>
            <p className={styles.featureDesc}>
              Fullscreen mode with the 5-state palette, server-synchronized timer, offline
              autosave buffer, and clear-response controls.
            </p>
            <div className={styles.metaChips}>
              <span className={styles.metaChip}>5-state palette</span>
              <span className={styles.metaChip}>Offline autosave</span>
              <span className={styles.metaChip}>PDF report</span>
            </div>
          </div>

          <div className={`${styles.featureCard} ${styles.span6}`}>
            <span className={styles.featureIcon} style={{ backgroundColor: 'var(--subj-maths-bg)', color: 'var(--subj-maths)' }}>
              <ShieldCheck size={18} strokeWidth={1.5} />
            </span>
            <h3 className={styles.featureTitle}>Row-level security and immutable audit log</h3>
            <p className={styles.featureDesc}>
              Every student attempt is isolated by Postgres RLS. Answer keys never reach the
              browser during live exams, and audit log rows cannot be edited or deleted.
            </p>
          </div>

          <div className={`${styles.featureCard} ${styles.span6}`}>
            <span className={styles.featureIcon}>
              <Calculator size={18} strokeWidth={1.5} />
            </span>
            <h3 className={styles.featureTitle}>Score vs percentile estimator</h3>
            <p className={styles.featureDesc}>
              Check your expected JEE Main percentile band and approximate AIR from any score out
              of 300 with shift difficulty adjustment — free and no login required.
            </p>
            <div>
              <Link to="/percentile-calculator" className="btn btn-outline btn-sm">
                Open calculator <ArrowRight size={14} strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Practice Modes */}
      <section className="container">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Four practice modes</h2>
        </div>

        <div className={styles.modesGrid}>
          <Link to="/tests" className={styles.modeCard}>
            <span className={styles.modeIndex}>01</span>
            <strong className={styles.modeCardTitle}>Full-length mocks</strong>
            <p className={styles.modeCardDesc}>
              180-minute timed simulations with Physics, Chemistry, and Mathematics sections.
            </p>
            <span className={styles.modeCardAction}>
              Open mode <ArrowRight size={14} strokeWidth={1.5} />
            </span>
          </Link>

          <Link to="/pyqs" className={styles.modeCard}>
            <span className={styles.modeIndex}>02</span>
            <strong className={styles.modeCardTitle}>Shift-wise PYQs</strong>
            <p className={styles.modeCardDesc}>
              Filter by exam year, session, and shift with verification status tags.
            </p>
            <span className={styles.modeCardAction}>
              Open mode <ArrowRight size={14} strokeWidth={1.5} />
            </span>
          </Link>

          <Link to="/practice/subject" className={styles.modeCard}>
            <span className={styles.modeIndex}>03</span>
            <strong className={styles.modeCardTitle}>Chapter drills</strong>
            <p className={styles.modeCardDesc}>
              Practice one question at a time with solutions and topic mastery tracking.
            </p>
            <span className={styles.modeCardAction}>
              Open mode <ArrowRight size={14} strokeWidth={1.5} />
            </span>
          </Link>

          <Link to="/bookmarks" className={styles.modeCard}>
            <span className={styles.modeIndex}>04</span>
            <strong className={styles.modeCardTitle}>Revision queue</strong>
            <p className={styles.modeCardDesc}>
              Bookmark tricky problems and re-attempt them in a dedicated queue.
            </p>
            <span className={styles.modeCardAction}>
              Open mode <ArrowRight size={14} strokeWidth={1.5} />
            </span>
          </Link>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="container">
        <div className={styles.bottomCta}>
          <h2 className={styles.bottomCtaTitle}>Sit a real CBT mock today</h2>
          <p className={styles.bottomCtaSub}>
            Try the 6-question demo without signing up, or create a free account to save
            attempts and review full analytics.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
            <Link to={user ? '/dashboard' : '/register'} className="btn btn-primary" style={{ height: 44, padding: '0 20px' }}>
              <span>{user ? 'Open dashboard' : 'Create free account'}</span>
              <ArrowRight size={16} strokeWidth={1.5} />
            </Link>
            <Link to="/demo" className="btn btn-secondary" style={{ height: 44, padding: '0 20px' }}>
              <Play size={15} strokeWidth={1.5} />
              <span>Try live demo</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={`container ${styles.footer}`}>
        <div>
          <strong>{t.brand.name}</strong> — Free JEE Main Paper 1 practice platform.{' '}
          <span style={{ fontSize: '0.78rem' }}>{t.brand.disclaimer}</span>
        </div>
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
          <Link to="/percentile-calculator">Percentile calculator</Link>
          <Link to="/demo">Live demo</Link>
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms</Link>
          <a href="mailto:support@jeecbt.example.com">Contact</a>
        </div>
      </footer>
    </div>
  );
};
