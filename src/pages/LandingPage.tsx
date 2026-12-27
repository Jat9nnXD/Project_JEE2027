import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Monitor,
  BookOpen,
  BarChart3,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Clock,
  Layers,
  Bookmark,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { MathText } from '../components/MathText';
import styles from './LandingPage.module.css';

const SAMPLE_OPTIONS = [
  { label: 'A', text: '$\\frac{1}{3}$' },
  { label: 'B', text: '$\\frac{1}{2}$' },
  { label: 'C', text: '$\\frac{2}{3}$' },
  { label: 'D', text: '$1$' },
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useI18n();
  const [selectedOpt, setSelectedOpt] = useState<string>('A');

  return (
    <div className={styles.landing}>
      {/* Hero */}
      <section className={`container ${styles.heroSection}`}>
        <div className={styles.heroGrid}>
          <div>
            <span className="badge badge-info" style={{ marginBottom: '0.85rem' }}>
              JEE Main Paper 1 (B.E./B.Tech.) • Free CBT Platform
            </span>
            <h1 className={styles.heroTitle}>
              {t.brand.name}: {t.brand.tagline}
            </h1>
            <p className={styles.heroLead}>
              An authentic, distraction-free Computer-Based Test platform built for Class 11,
              Class 12, and drop-year JEE Main aspirants. Practice previous-year papers,
              full-length mocks, and chapter drills with server-verified scoring.
            </p>

            <div className={styles.heroHighlights}>
              <div className={styles.highlightItem}>
                <CheckCircle2 size={16} color="var(--status-success)" />
                <span>100% Free for Students</span>
              </div>
              <div className={styles.highlightItem}>
                <CheckCircle2 size={16} color="var(--status-success)" />
                <span>NTA-Inspired 5-State Palette</span>
              </div>
              <div className={styles.highlightItem}>
                <CheckCircle2 size={16} color="var(--status-success)" />
                <span>Server-Synchronized Timer</span>
              </div>
              <div className={styles.highlightItem}>
                <CheckCircle2 size={16} color="var(--status-success)" />
                <span>KaTeX Math &amp; PYQ Sources</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
              <Link to={user ? '/dashboard' : '/register'} className="btn btn-primary">
                <span>{user ? 'Go to Dashboard' : 'Start Practicing'}</span>
                <ArrowRight size={16} />
              </Link>
              <Link to="/demo" className="btn btn-outline">
                <Monitor size={16} />
                <span>Try Live Demo</span>
              </Link>
              {!user && (
                <Link to="/login" className="btn btn-secondary">
                  Log In
                </Link>
              )}
            </div>
          </div>

          {/* Interactive Mini CBT Preview */}
          <div className={styles.previewCard} aria-label="Interactive CBT interface preview">
            <div className={styles.previewHeader}>
              <span>CBT Interface Preview • Mathematics</span>
              <span className={styles.previewTimer}>
                <Clock size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                02:54:18
              </span>
            </div>
            <div className={styles.previewBody}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                <strong>Question 12 • Single Correct</strong>
                <span>+4 / -1</span>
              </div>
              <div style={{ fontSize: '0.94rem', color: 'var(--text-primary)' }}>
                <MathText text="Evaluate the definite integral $I = \int_0^1 x^2\,dx$." />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {SAMPLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setSelectedOpt(opt.label)}
                    className={`${styles.previewOption} ${
                      selectedOpt === opt.label ? styles.previewOptionSelected : ''
                    }`}
                  >
                    <strong>({opt.label})</strong>
                    <MathText text={opt.text} />
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.previewFooter}>
              <span>5-State Palette</span>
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
      </section>

      {/* Core Features */}
      <section className="container">
        <div className={styles.sectionHeader}>
          <h2 style={{ marginBottom: '0.25rem' }}>Built for Serious JEE Preparation</h2>
          <p className={styles.sectionSub}>
            Every workflow is designed around real examination discipline and transparent analytics.
          </p>
        </div>
        <div className="grid-3">
          <div className="card">
            <div className="icon-badge" style={{ marginBottom: '0.85rem' }}>
              <Monitor size={18} />
            </div>
            <h3>NTA-Inspired CBT Interface</h3>
            <p style={{ fontSize: '0.9rem', marginBottom: 0 }}>
              Distraction-free exam screen with the 5-state question palette, subject tabs,
              clear-response, mark-for-review, and instant autosave.
            </p>
          </div>
          <div className="card">
            <div className="icon-badge" style={{ marginBottom: '0.85rem' }}>
              <BookOpen size={18} />
            </div>
            <h3>Previous Year Papers &amp; Drills</h3>
            <p style={{ fontSize: '0.9rem', marginBottom: 0 }}>
              Attempt shift-wise JEE Main Paper 1 PYQs, subject-wise drills, and chapter-wise
              questions with KaTeX math rendering and source references.
            </p>
          </div>
          <div className="card">
            <div className="icon-badge" style={{ marginBottom: '0.85rem' }}>
              <BarChart3 size={18} />
            </div>
            <h3>Server-Verified Analytics</h3>
            <p style={{ fontSize: '0.9rem', marginBottom: 0 }}>
              Track score progression, subject-wise accuracy, time spent per question, and
              question-by-question answer review after every submission.
            </p>
          </div>
        </div>
      </section>

      {/* Practice Modes Strip */}
      <section className="container">
        <div className="card" style={{ backgroundColor: 'var(--bg-surface)' }}>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Four Focused Practice Modes</h2>
          <div className="grid-4">
            <Link to="/tests" className={`card card-interactive ${styles.modeCard}`}>
              <strong className={styles.modeCardTitle}>
                <Clock size={15} color="var(--accent-primary)" /> Full-Length Mocks
              </strong>
              <p className={styles.modeCardDesc}>
                180-minute timed simulations with Physics, Chemistry, and Mathematics sections.
              </p>
              <span className={styles.modeCardAction}>
                Start mode <ArrowRight size={14} />
              </span>
            </Link>
            <Link to="/pyqs" className={`card card-interactive ${styles.modeCard}`}>
              <strong className={styles.modeCardTitle}>
                <BookOpen size={15} color="var(--accent-primary)" /> Shift-wise PYQs
              </strong>
              <p className={styles.modeCardDesc}>
                Filter by exam year, session, and shift with verification status badges.
              </p>
              <span className={styles.modeCardAction}>
                Start mode <ArrowRight size={14} />
              </span>
            </Link>
            <Link to="/practice/subject" className={`card card-interactive ${styles.modeCard}`}>
              <strong className={styles.modeCardTitle}>
                <Layers size={15} color="var(--accent-primary)" /> Subject &amp; Chapter Drills
              </strong>
              <p className={styles.modeCardDesc}>
                Practice one question at a time with immediate server-checked explanations.
              </p>
              <span className={styles.modeCardAction}>
                Start mode <ArrowRight size={14} />
              </span>
            </Link>
            <Link to="/bookmarks" className={`card card-interactive ${styles.modeCard}`}>
              <strong className={styles.modeCardTitle}>
                <Bookmark size={15} color="var(--accent-primary)" /> Bookmarked Revision
              </strong>
              <p className={styles.modeCardDesc}>
                Save tricky problems during practice and re-attempt them in a dedicated queue.
              </p>
              <span className={styles.modeCardAction}>
                Start mode <ArrowRight size={14} />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* CBT Workflow & PYQ Section */}
      <section className="container">
        <div className="grid-2">
          <div className="card">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <ShieldCheck size={19} color="var(--accent-primary)" />
              <span>Reliability &amp; Security Architecture</span>
            </h3>
            <ul style={{ paddingLeft: '1.25rem', color: 'var(--text-secondary)', margin: '0.5rem 0 0 0', fontSize: '0.9rem' }}>
              <li style={{ marginBottom: '0.4rem' }}>
                Server-generated start &amp; expiry timestamps prevent clock tampering and restore
                remaining time on refresh.
              </li>
              <li style={{ marginBottom: '0.4rem' }}>
                Responses autosave immediately and buffer locally during temporary network drops.
              </li>
              <li>
                Atomic PostgreSQL scoring evaluates MCQs, numerical tolerances, and dropped questions.
              </li>
            </ul>
          </div>

          <div className="card">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CheckCircle2 size={19} color="var(--status-success)" />
              <span>PYQ Verification &amp; Transparency</span>
            </h3>
            <ul style={{ paddingLeft: '1.25rem', color: 'var(--text-secondary)', margin: '0.5rem 0 0 0', fontSize: '0.9rem' }}>
              <li style={{ marginBottom: '0.4rem' }}>
                Every previous-year question records its exam year, session, shift, and source
                reference.
              </li>
              <li style={{ marginBottom: '0.4rem' }}>
                Questions are clearly tagged as Officially Verified, Independently Reviewed,
                Pending Verification, Disputed, or Dropped.
              </li>
              <li style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                {t.brand.disclaimer}
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={`container ${styles.footer}`}>
        <div>
          <strong>{t.brand.name}</strong> — Free JEE Main Paper 1 Practice Platform.
        </div>
        <div style={{ display: 'flex', gap: '1.25rem' }}>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms">Terms &amp; Conditions</Link>
          <a href="mailto:support@jeecbt.example.com">Contact</a>
        </div>
      </footer>
    </div>
  );
};
