import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Info,
  Lightbulb,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { ReadinessReport } from '../lib/readiness';

interface ExamReadinessPanelProps {
  report: ReadinessReport;
}

export const ExamReadinessPanel: React.FC<ExamReadinessPanelProps> = ({ report }) => {
  const stageBadgeClass =
    report.stage === 'established'
      ? 'badge-success'
      : report.stage === 'developing'
      ? 'badge-info'
      : report.stage === 'beginner'
      ? 'badge-warning'
      : 'badge-neutral';

  const confidenceBadgeClass =
    report.confidence === 'High'
      ? 'badge-success'
      : report.confidence === 'Medium'
      ? 'badge-warning'
      : 'badge-neutral';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Hero Score Card */}
      <div className="card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1.25rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Compass size={20} style={{ color: 'var(--accent-primary)' }} />
                Exam Readiness Score
              </h2>
              <span className={`badge ${stageBadgeClass}`}>{report.stageLabel}</span>
              <span className={`badge ${confidenceBadgeClass}`}>
                Confidence: {report.confidence} ({report.dataCoveragePercent}% data)
              </span>
            </div>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Internal JEE Main 2027 preparation index — not an official NTA percentile or rank.
            </p>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div className="tabular-nums" style={{ fontSize: '2.4rem', fontWeight: 700, lineHeight: 1, color: 'var(--accent-primary)' }}>
              {report.overallScore !== null ? `${report.overallScore}` : '—'}
              {report.overallScore !== null && (
                <span style={{ fontSize: '1rem', fontWeight: 500, color: 'var(--text-muted)' }}> / 100</span>
              )}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              {report.mockTestsCount} mocks &middot; {report.totalQuestionsAttempted} Qs &middot; {report.activeDaysLast28} active days (28d)
            </div>
          </div>
        </div>

        {/* Data sufficiency notice */}
        {report.stage === 'insufficient_data' ? (
          <div className="alert alert-info" style={{ marginTop: '1rem' }}>
            <Info size={18} style={{ flexShrink: 0 }} />
            <div style={{ fontSize: '0.86rem' }}>
              <strong>Not enough data yet to compute a reliable readiness score.</strong>{' '}
              Complete at least 1 mock test or attempt 10 chapter practice questions to unlock your score.
              For <em>Established Readiness</em>, aim for {report.requiredNext.mocksNeeded} more mock test(s) and{' '}
              {report.requiredNext.questionsNeeded} more attempted questions.
            </div>
          </div>
        ) : (
          report.stage !== 'established' && (
            <div className="alert alert-warning" style={{ marginTop: '1rem' }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <div style={{ fontSize: '0.84rem' }}>
                To reach <strong>Established Readiness (High confidence)</strong>, complete{' '}
                {report.requiredNext.mocksNeeded > 0 ? `${report.requiredNext.mocksNeeded} more mock test(s)` : '0 more mock tests'}
                {report.requiredNext.mocksNeeded > 0 && report.requiredNext.questionsNeeded > 0 ? ' and ' : ''}
                {report.requiredNext.questionsNeeded > 0 ? `${report.requiredNext.questionsNeeded} more practice questions` : ''}.
                Missing components are proportionally redistributed instead of penalized as zero.
              </div>
            </div>
          )
        )}

        {/* Transparent Weighted Breakdown */}
        <div style={{ marginTop: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Score Calculation Breakdown
          </div>
          {report.components.map((comp) => {
            const pct = comp.rawScore !== null ? Math.max(0, Math.min(1, comp.rawScore / 100)) : 0;
            return (
              <div key={comp.key} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.84rem' }}>
                  <span>
                    <strong>{comp.label}</strong>{' '}
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                      (Base {Math.round(comp.baseWeight * 100)}%
                      {comp.eligible ? ` → Effective ${Math.round(comp.effectiveWeight * 100)}%` : ' • excluded until data available'})
                    </span>
                  </span>
                  <span className="tabular-nums" style={{ fontWeight: 600 }}>
                    {comp.rawScore !== null ? `${comp.rawScore} / 100` : 'Insufficient data'}
                  </span>
                </div>
                <div style={{ height: 7, borderRadius: 999, backgroundColor: 'var(--bg-muted)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: '100%',
                      backgroundColor: comp.eligible ? 'var(--accent-primary)' : 'var(--border-strong)',
                      transformOrigin: 'left center',
                      transform: `scaleX(${pct}) translateZ(0)`,
                      transition: 'transform var(--dur-normal) var(--ease-snappy)',
                    }}
                  />
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{comp.reason}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Subject Readiness + Difficulty Readiness */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Target size={16} style={{ color: 'var(--accent-primary)' }} /> Subject Readiness
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            {report.subjectReadiness.map((s) => (
              <div key={s.subject}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', marginBottom: '0.25rem' }}>
                  <strong>{s.subject}</strong>
                  <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {s.accuracy !== null ? `${s.accuracy}% (${s.correct}/${s.attempted})` : 'No attempts yet'}
                  </span>
                </div>
                <div style={{ height: 8, borderRadius: 999, backgroundColor: 'var(--bg-muted)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: '100%',
                      backgroundColor: 'var(--accent-primary)',
                      transformOrigin: 'left center',
                      transform: `scaleX(${s.accuracy !== null ? Math.min(1, s.accuracy / 100) : 0}) translateZ(0)`,
                      transition: 'transform var(--dur-normal) var(--ease-snappy)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <TrendingUp size={16} style={{ color: 'var(--accent-primary)' }} /> Difficulty Readiness
            </h3>
          </div>
          <div className="grid-3">
            {report.difficultyReadiness.map((d) => (
              <div
                key={d.difficulty}
                style={{
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <span className={`badge badge-${d.difficulty}`} style={{ textTransform: 'capitalize' }}>
                  {d.difficulty}
                </span>
                <div className="tabular-nums" style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>
                  {d.accuracy !== null ? `${d.accuracy}%` : '—'}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {d.attempted} attempted
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recommendations & Next Chapter */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Lightbulb size={16} style={{ color: 'var(--accent-primary)' }} /> Actionable Recommendations
            </h3>
          </div>
          {report.recommendations.length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.88rem' }}>
              Keep practicing chapters and full mocks to receive personalized suggestions.
            </p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              {report.recommendations.map((rec, idx) => (
                <li key={idx}>{rec}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
          <div>
            <div className="card-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Award size={16} style={{ color: 'var(--accent-primary)' }} /> Recommended Next Chapter
              </h3>
            </div>
            {report.recommendedNextChapter ? (
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                  {report.recommendedNextChapter.chapterName}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  {report.recommendedNextChapter.subjectName} &middot;{' '}
                  {report.recommendedNextChapter.attempted > 0
                    ? `${report.recommendedNextChapter.accuracy}% accuracy (${report.recommendedNextChapter.attempted} attempted)`
                    : `${report.recommendedNextChapter.totalQuestions} questions ready to practice`}
                </div>
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.88rem' }}>Explore the Chapter Library to pick your next target.</p>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link to="/practice/chapter" className="btn btn-primary btn-sm">
              Practice Chapters <ArrowRight size={14} />
            </Link>
            <Link to="/tests" className="btn btn-secondary btn-sm">
              Take Mock Test
            </Link>
          </div>
        </div>
      </div>

      {/* Strong & Weak Chapters */}
      {(report.strongChapters.length > 0 || report.weakChapters.length > 0) && (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <h3 style={{ margin: 0, color: 'var(--status-success)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <CheckCircle2 size={16} /> Strong Chapters
              </h3>
            </div>
            {report.strongChapters.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.86rem' }}>Chapters with ≥75% accuracy appear here.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {report.strongChapters.map((c) => (
                  <div key={c.chapterId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                    <span>{c.chapterName} <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>({c.subjectName})</span></span>
                    <span className="badge badge-success">{c.accuracy}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <h3 style={{ margin: 0, color: 'var(--status-danger)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <AlertCircle size={16} /> Weak Chapters
              </h3>
            </div>
            {report.weakChapters.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.86rem' }}>Chapters below 60% accuracy appear here for revision.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {report.weakChapters.map((c) => (
                  <div key={c.chapterId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                    <span>{c.chapterName} <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>({c.subjectName})</span></span>
                    <span className="badge badge-danger">{c.accuracy}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
