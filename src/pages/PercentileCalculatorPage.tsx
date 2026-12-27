import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calculator,
  ArrowRight,
  Play,
  Share2,
  Check,
  Copy,
  TrendingUp,
  Info,
} from 'lucide-react';

type ShiftDifficulty = 'easy' | 'moderate' | 'tough';

interface Band {
  min: number;
  max: number;
  pMin: number;
  pMax: number;
  rMin: number;
  rMax: number;
  tier: string;
}

// Historical aggregate JEE Main Paper 1 (out of 300) reference bands (~13–14L candidates).
const SCORE_BANDS: Band[] = [
  { min: 250, max: 300, pMin: 99.85, pMax: 100.0, rMin: 1, rMax: 2100, tier: 'Top NITs CSE / IIIT-H' },
  { min: 220, max: 249, pMin: 99.5, pMax: 99.84, rMin: 2101, rMax: 7000, tier: 'Top 5 NITs Core / CSE' },
  { min: 190, max: 219, pMin: 99.0, pMax: 99.49, rMin: 7001, rMax: 14000, tier: 'NITs / IIITs Strong Branches' },
  { min: 165, max: 189, pMin: 98.2, pMax: 98.99, rMin: 14001, rMax: 25500, tier: 'Good NITs / IIITs' },
  { min: 140, max: 164, pMin: 97.0, pMax: 98.19, rMin: 25501, rMax: 42000, tier: 'Mid NITs / State Top' },
  { min: 115, max: 139, pMin: 95.0, pMax: 96.99, rMin: 42001, rMax: 70000, tier: 'JEE Advanced Qualified' },
  { min: 90, max: 114, pMin: 91.5, pMax: 94.99, rMin: 70001, rMax: 120000, tier: 'Borderline Adv Cutoff' },
  { min: 65, max: 89, pMin: 84.0, pMax: 91.49, rMin: 120001, rMax: 225000, tier: 'Keep Drilling Weak Topics' },
  { min: 40, max: 64, pMin: 70.0, pMax: 83.99, rMin: 225001, rMax: 420000, tier: 'Focus on High-Weightage PYQs' },
  { min: 0, max: 39, pMin: 10.0, pMax: 69.99, rMin: 420001, rMax: 1250000, tier: 'Build Core Fundamentals' },
];

const SHIFT_OFFSET: Record<ShiftDifficulty, { delta: number; label: string; note: string }> = {
  easy: { delta: -12, label: 'Easy Shift', note: 'Higher cutoffs — equivalent to ~12 marks lower in moderate.' },
  moderate: { delta: 0, label: 'Moderate Shift', note: 'Balanced historical aggregate benchmark.' },
  tough: { delta: 14, label: 'Tough Shift', note: 'Lower cutoffs — equivalent to ~14 marks higher in moderate.' },
};

export const PercentileCalculatorPage: React.FC = () => {
  const [score, setScore] = useState(165);
  const [difficulty, setDifficulty] = useState<ShiftDifficulty>('moderate');
  const [copied, setCopied] = useState(false);

  const estimate = useMemo(() => {
    const adjusted = Math.max(0, Math.min(300, score + SHIFT_OFFSET[difficulty].delta));
    const band = SCORE_BANDS.find((b) => adjusted >= b.min && adjusted <= b.max) ?? SCORE_BANDS[SCORE_BANDS.length - 1];
    const span = Math.max(1, band.max - band.min);
    const ratio = Math.max(0, Math.min(1, (adjusted - band.min) / span));
    const point = Math.round((band.pMin + ratio * (band.pMax - band.pMin)) * 100) / 100;
    const rankEst = Math.max(1, Math.round(band.rMax - ratio * (band.rMax - band.rMin)));
    return { band, point, rankEst, adjusted };
  }, [score, difficulty]);

  const shareText = `At ${score}/300 (${SHIFT_OFFSET[difficulty].label}), my estimated JEE Main percentile is ~${estimate.point}%ile (AIR ~${estimate.rankEst.toLocaleString('en-IN')}) on Easy Learns! Check yours free:`;
  const pageUrl = typeof window !== 'undefined' ? `${window.location.origin}/percentile-calculator` : '/percentile-calculator';
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${pageUrl}`)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${pageUrl}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="container" style={{ maxWidth: 920, paddingTop: '1.5rem', paddingBottom: '3rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <span className="badge badge-info" style={{ marginBottom: '0.6rem' }}>
          <Calculator size={13} /> Free JEE Main 2027 Tool &bull; No Login
        </span>
        <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.35rem)', marginBottom: '0.35rem' }}>
          JEE Main Score vs Percentile Calculator
        </h1>
        <p style={{ margin: 0, maxWidth: 640 }}>
          Enter your expected mock or exam score out of 300 to estimate your JEE Main Paper 1
          percentile band, expected AIR range, and next milestone.
        </p>
      </div>

      {/* Main Calculator Card */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem', alignItems: 'center' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.45rem' }}>
              <label htmlFor="score-input" className="form-label" style={{ margin: 0 }}>
                Your Score (out of 300)
              </label>
              <strong className="mono" style={{ fontSize: '1.4rem', color: 'var(--accent-text)' }}>
                {score} / 300
              </strong>
            </div>
            <input
              id="score-range"
              type="range"
              min={0}
              max={300}
              step={1}
              value={score}
              onChange={(e) => setScore(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              <span>0</span>
              <span>100</span>
              <span>200</span>
              <span>300</span>
            </div>
            <input
              id="score-input"
              type="number"
              min={0}
              max={300}
              className="form-input mono"
              value={score}
              onChange={(e) => {
                const v = Number(e.target.value);
                setScore(Number.isFinite(v) ? Math.max(0, Math.min(300, Math.round(v))) : 0);
              }}
              style={{ marginTop: '0.65rem', maxWidth: 160 }}
            />
          </div>

          <div>
            <span className="form-label" style={{ display: 'block', marginBottom: '0.45rem' }}>
              Shift Difficulty
            </span>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              {(['easy', 'moderate', 'tough'] as const).map((level) => {
                const active = difficulty === level;
                return (
                  <button
                    key={level}
                    type="button"
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setDifficulty(level)}
                  >
                    {SHIFT_OFFSET[level].label}
                  </button>
                );
              })}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.5rem 0 0' }}>
              {SHIFT_OFFSET[difficulty].note}
            </p>
          </div>
        </div>

        {/* Instant Output Cards */}
        <div className="grid-3">
          <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--subj-physics-soft)', border: '1px solid color-mix(in srgb, var(--subj-physics) 25%, transparent)' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--subj-physics)' }}>Estimated Percentile</div>
            <div className="tabular-nums" style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.2rem' }}>
              {estimate.point}%ile
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              Band: {estimate.band.pMin}–{estimate.band.pMax}%
            </div>
          </div>

          <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--subj-chemistry-soft)', border: '1px solid color-mix(in srgb, var(--subj-chemistry) 25%, transparent)' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--subj-chemistry)' }}>Estimated AIR (approx.)</div>
            <div className="tabular-nums" style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '0.2rem' }}>
              ~{estimate.rankEst.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              Range: {estimate.band.rMin.toLocaleString('en-IN')} – {estimate.band.rMax.toLocaleString('en-IN')}
            </div>
          </div>

          <div style={{ padding: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--subj-maths-soft)', border: '1px solid color-mix(in srgb, var(--subj-maths) 25%, transparent)' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--subj-maths)' }}>Likely Milestone</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', marginTop: '0.45rem' }}>
              {estimate.band.tier}
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              Based on historical trends
            </div>
          </div>
        </div>

        {/* Share & Action Row */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.85rem', borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
              <Share2 size={14} /> Share on WhatsApp
            </a>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopy}>
              {copied ? <Check size={14} color="var(--status-success)" /> : <Copy size={14} />}
              <span>{copied ? 'Copied!' : 'Copy Result'}</span>
            </button>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link to="/demo" className="btn btn-outline btn-sm">
              <Play size={14} /> Try Live Demo
            </Link>
            <Link to="/register" className="btn btn-primary btn-sm">
              <span>Test Your Real Score</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>

      {/* Reference Table */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
          <TrendingUp size={17} color="var(--accent-primary)" />
          <h2 style={{ fontSize: '1.02rem', margin: 0 }}>JEE Main Marks vs Percentile Reference Table</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Marks (out of 300)</th>
                <th>Expected Percentile</th>
                <th>Approx. Rank (AIR)</th>
                <th>Milestone</th>
              </tr>
            </thead>
            <tbody>
              {SCORE_BANDS.slice(0, 8).map((b) => (
                <tr key={b.min}>
                  <td className="mono" style={{ fontWeight: 600 }}>{b.min} – {b.max}</td>
                  <td className="tabular-nums">{b.pMin}% – {b.pMax}%</td>
                  <td className="tabular-nums">{b.rMin.toLocaleString('en-IN')} – {b.rMax.toLocaleString('en-IN')}</td>
                  <td>{b.tier}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="alert alert-info">
        <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <span style={{ fontSize: '0.82rem' }}>
          Disclaimer: This estimator uses historical aggregate JEE Main Paper 1 trends (~13–14 lakh
          candidates). Actual NTA percentiles depend on shift difficulty and total candidates. Not
          affiliated with NTA.
        </span>
      </div>
    </div>
  );
};
