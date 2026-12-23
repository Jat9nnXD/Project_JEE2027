import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  User,
  Target,
  Award,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  History,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Result } from '../types/database';

interface ResultWithTest extends Result {
  tests?: { title: string; category: string } | null;
}

interface TopicStat {
  topic: string;
  correct: number;
  incorrect: number;
  accuracy: number;
}

export const ProfilePage: React.FC = () => {
  const { user, profile, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [targetYear, setTargetYear] = useState('');
  const [saving, setSaving] = useState(false);

  const [results, setResults] = useState<ResultWithTest[]>([]);
  const [topicMap, setTopicMap] = useState<Record<string, string>>({});
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setTargetYear(profile.target_year ? String(profile.target_year) : '');
    }
  }, [profile]);

  useEffect(() => {
    const client = supabase;
    if (!client || !user) {
      setLoadingStats(false);
      return;
    }

    const loadProfileData = async () => {
      setLoadingStats(true);
      const { data: resData } = await client
        .from('results')
        .select('*, tests(title, category)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      const rows = (resData as ResultWithTest[]) ?? [];
      setResults(rows);

      // Collect all question IDs from submitted results to map topic/chapter
      const qIds = Array.from(
        new Set(
          rows.flatMap((r) => (r.question_results ?? []).map((qr) => qr.question_id))
        )
      );

      if (qIds.length > 0) {
        const { data: qData } = await client
          .from('questions')
          .select('id, topic, chapter:chapters(name)')
          .in('id', qIds);

        const map: Record<string, string> = {};
        for (const q of (qData as unknown as Array<{ id: string; topic: string; chapter?: { name: string } | null }>) ?? []) {
          map[q.id] = q.topic || q.chapter?.name || 'General';
        }
        setTopicMap(map);
      }
      setLoadingStats(false);
    };

    loadProfileData();
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !profile) return;
    setSaving(true);

    const trimmedName = fullName.trim();
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: trimmedName,
        target_year: targetYear ? Number(targetYear) : null,
      })
      .eq('id', profile.id);

    if (!error) {
      await supabase.auth.updateUser({ data: { full_name: trimmedName } });
    }

    setSaving(false);

    if (error) {
      showToast(error.message, 'error');
      return;
    }
    await refreshProfile();
    showToast('Profile updated successfully', 'success');
  };

  const stats = useMemo(() => {
    const totalTests = results.length;
    const totalScore = results.reduce((s, r) => s + Number(r.total_score), 0);
    const totalMax = results.reduce((s, r) => s + Number(r.max_marks), 0);
    const avgScore = totalTests > 0 ? Math.round((totalScore / totalTests) * 10) / 10 : 0;
    const avgAccuracy =
      totalTests > 0
        ? Math.round(
            (results.reduce((s, r) => s + Number(r.accuracy_percent), 0) / totalTests) * 10
          ) / 10
        : 0;
    return { totalTests, totalScore, totalMax, avgScore, avgAccuracy };
  }, [results]);

  const topicBreakdown = useMemo(() => {
    const agg: Record<string, { correct: number; incorrect: number }> = {};
    for (const r of results) {
      for (const qr of r.question_results ?? []) {
        if (qr.status !== 'correct' && qr.status !== 'incorrect') continue;
        const topic = topicMap[qr.question_id] || qr.subject_name || 'General';
        if (!agg[topic]) agg[topic] = { correct: 0, incorrect: 0 };
        if (qr.status === 'correct') agg[topic].correct += 1;
        else agg[topic].incorrect += 1;
      }
    }

    const list: TopicStat[] = Object.entries(agg).map(([topic, d]) => {
      const total = d.correct + d.incorrect;
      return {
        topic,
        correct: d.correct,
        incorrect: d.incorrect,
        accuracy: total > 0 ? Math.round((d.correct / total) * 100) : 0,
      };
    });

    return {
      strong: list.filter((t) => t.accuracy >= 75).sort((a, b) => b.accuracy - a.accuracy),
      needImprovement: list
        .filter((t) => t.accuracy >= 50 && t.accuracy < 75)
        .sort((a, b) => b.accuracy - a.accuracy),
      weak: list.filter((t) => t.accuracy < 50).sort((a, b) => a.accuracy - b.accuracy),
    };
  }, [results, topicMap]);

  const displayName =
    profile?.full_name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    profile?.email ||
    'Aspirant';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Profile Header Card */}
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              backgroundColor: 'var(--accent-primary)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.25rem',
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {initials || <User size={24} />}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: '1.45rem' }}>{displayName}</h1>
              {profile?.role === 'admin' ? (
                <span className="badge badge-info">
                  <ShieldCheck size={12} /> Developer &amp; Admin
                </span>
              ) : (
                <span className="badge badge-neutral">
                  <User size={12} /> Student
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              {profile?.email || user?.email}
              {profile?.target_year ? ` • Target: JEE Main ${profile.target_year}` : ''}
              {profile?.created_at
                ? ` • Joined ${new Date(profile.created_at).toLocaleDateString()}`
                : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {profile?.role === 'admin' && (
            <Link to="/admin" className="btn btn-secondary btn-sm">
              <ShieldCheck size={15} /> Admin Panel
            </Link>
          )}
          <Link to="/tests" className="btn btn-primary btn-sm">
            Take a Mock Test
          </Link>
        </div>
      </div>

      {/* KPI Snapshot */}
      <div className="grid-4">
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <History size={14} /> Test History
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {loadingStats ? '—' : stats.totalTests}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Target size={14} /> Accuracy Rate
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {stats.totalTests > 0 ? `${stats.avgAccuracy}%` : '—'}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Award size={14} /> Total Score
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {stats.totalTests > 0 ? `${stats.totalScore} / ${stats.totalMax}` : '—'}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <TrendingUp size={14} /> Average Score
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {stats.totalTests > 0 ? stats.avgScore : '—'}
          </div>
        </div>
      </div>

      {/* Topic Strength Analysis */}
      <div className="grid-3">
        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--status-success)' }}>
              <CheckCircle2 size={17} /> Strong Topics (≥75%)
            </h3>
          </div>
          {topicBreakdown.strong.length === 0 ? (
            <p style={{ fontSize: '0.86rem', margin: 0 }}>
              Complete mock tests to identify your strongest topics.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {topicBreakdown.strong.map((t) => (
                <div key={t.topic} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                  <span>{t.topic}</span>
                  <span className="badge badge-success">{t.accuracy}%</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--status-warning)' }}>
              <TrendingUp size={17} /> Need Improvement (50–74%)
            </h3>
          </div>
          {topicBreakdown.needImprovement.length === 0 ? (
            <p style={{ fontSize: '0.86rem', margin: 0 }}>
              Topics with 50%–74% accuracy will appear here after test attempts.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {topicBreakdown.needImprovement.map((t) => (
                <div key={t.topic} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                  <span>{t.topic}</span>
                  <span className="badge badge-warning">{t.accuracy}%</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--status-danger)' }}>
              <AlertTriangle size={17} /> Weak Topics (&lt;50%)
            </h3>
          </div>
          {topicBreakdown.weak.length === 0 ? (
            <p style={{ fontSize: '0.86rem', margin: 0 }}>
              Topics below 50% accuracy will be flagged here for targeted revision.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {topicBreakdown.weak.map((t) => (
                <div key={t.topic} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                  <span>{t.topic}</span>
                  <span className="badge badge-danger">{t.accuracy}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Test History + Edit Profile */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0 }}>Recent Test History</h3>
            <Link to="/history" style={{ fontSize: '0.85rem' }}>View all</Link>
          </div>
          {results.length === 0 ? (
            <p style={{ fontSize: '0.88rem', margin: 0 }}>
              No completed tests yet. Start a mock test to build your history.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Test</th>
                    <th>Score</th>
                    <th>Accuracy</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {results.slice(0, 5).map((r) => (
                    <tr key={r.id}>
                      <td>{r.tests?.title ?? 'Mock Test'}</td>
                      <td><strong>{r.total_score}</strong> / {r.max_marks}</td>
                      <td>{r.accuracy_percent}%</td>
                      <td>
                        <Link to={`/results/${r.attempt_id}`} className="btn btn-secondary btn-sm">
                          Review
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0 }}>Account Details</h3>
          </div>
          <form onSubmit={handleSave}>
            <div className="form-group">
              <label className="form-label" htmlFor="prof-email">Email</label>
              <input id="prof-email" className="form-input" value={profile?.email ?? user?.email ?? ''} disabled />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="prof-role">Account Role</label>
              <input
                id="prof-role"
                className="form-input"
                value={profile?.role === 'admin' ? 'Developer & Admin' : 'Student'}
                disabled
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="prof-name">Full Name</label>
              <input
                id="prof-name"
                className="form-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="prof-year">Target JEE Main Year</label>
              <select
                id="prof-year"
                className="form-select"
                value={targetYear}
                onChange={(e) => setTargetYear(e.target.value)}
              >
                <option value="">Not specified</option>
                <option value="2026">2026</option>
                <option value="2027">2027</option>
                <option value="2028">2028</option>
              </select>
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
