import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Camera,
  Trash2,
  Copy,
  Check,
  Clock,
  BookOpen,
  Sliders,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Result, StudentPrepPreferences } from '../types/database';

interface ResultWithTest extends Result {
  tests?: { title: string; category: string } | null;
}

interface TopicStat {
  topic: string;
  correct: number;
  incorrect: number;
  accuracy: number;
}

interface SubjectStat {
  subject: string;
  score: number;
  maxMarks: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracy: number;
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function getExtFromMime(mime: string): string {
  switch (mime) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/gif':
      return 'gif';
    default:
      return 'jpg';
  }
}

export const ProfilePage: React.FC = () => {
  const { user, profile, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [targetExam, setTargetExam] = useState('JEE Main 2027');
  const [targetYear, setTargetYear] = useState('2027');
  const [targetPercentile, setTargetPercentile] = useState('');
  const [dailyHours, setDailyHours] = useState('6');
  const [preferredShift, setPreferredShift] = useState<StudentPrepPreferences['preferred_shift']>('morning');
  const [examSessionTarget, setExamSessionTarget] = useState<StudentPrepPreferences['exam_session_target']>('both');
  const [focusSubject, setFocusSubject] = useState<StudentPrepPreferences['focus_subject']>('Balanced');
  const [studyMode, setStudyMode] = useState<StudentPrepPreferences['study_mode']>('self_study');

  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const [results, setResults] = useState<ResultWithTest[]>([]);
  const [topicMap, setTopicMap] = useState<Record<string, string>>({});
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name || '');
    setTargetExam(profile.target_exam || 'JEE Main 2027');
    setTargetYear(profile.target_year ? String(profile.target_year) : '2027');
    setTargetPercentile(
      profile.target_percentile !== null && profile.target_percentile !== undefined
        ? String(profile.target_percentile)
        : ''
    );
    const prefs = profile.prep_preferences ?? {};
    setDailyHours(prefs.daily_study_hours ? String(prefs.daily_study_hours) : '6');
    setPreferredShift(prefs.preferred_shift ?? 'morning');
    setExamSessionTarget(prefs.exam_session_target ?? 'both');
    setFocusSubject(prefs.focus_subject ?? 'Balanced');
    setStudyMode(prefs.study_mode ?? 'self_study');
    setAvatarLoadError(false);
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

  const handleCopyStudentId = async () => {
    const idText = profile?.student_id;
    if (!idText) return;
    try {
      await navigator.clipboard.writeText(idText);
      setCopiedId(true);
      showToast('Student ID copied!', 'success');
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      showToast('Could not copy Student ID', 'error');
    }
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !supabase || !user) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      showToast('Please upload a JPG, PNG, WebP, or GIF image.', 'error');
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      showToast('Profile picture must be 2 MB or smaller.', 'error');
      return;
    }

    setUploadingAvatar(true);
    try {
      const ext = getExtFromMime(file.type);
      const storagePath = `${user.id}/avatar.${ext}`;

      // Remove any previous avatar file with a different extension in user's folder
      const { data: existingFiles } = await supabase.storage
        .from('avatars')
        .list(user.id);
      if (existingFiles && existingFiles.length > 0) {
        const toRemove = existingFiles
          .map((f) => `${user.id}/${f.name}`)
          .filter((path) => path !== storagePath);
        if (toRemove.length > 0) {
          await supabase.storage.from('avatars').remove(toRemove);
        }
      }

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(storagePath, file, {
          upsert: true,
          contentType: file.type,
          cacheControl: '3600',
        });

      if (uploadError) {
        showToast(uploadError.message, 'error');
        return;
      }

      const { data: publicData } = supabase.storage
        .from('avatars')
        .getPublicUrl(storagePath);

      const cacheBustedUrl = `${publicData.publicUrl}?t=${Date.now()}`;

      const { error: dbError } = await supabase
        .from('profiles')
        .update({ avatar_url: cacheBustedUrl })
        .eq('id', user.id);

      if (dbError) {
        showToast(dbError.message, 'error');
        return;
      }

      setAvatarLoadError(false);
      await refreshProfile();
      showToast('Profile picture updated!', 'success');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!supabase || !user || !profile?.avatar_url) return;
    setRemovingAvatar(true);
    try {
      const { data: existingFiles } = await supabase.storage
        .from('avatars')
        .list(user.id);
      if (existingFiles && existingFiles.length > 0) {
        await supabase.storage
          .from('avatars')
          .remove(existingFiles.map((f) => `${user.id}/${f.name}`));
      }

      const { error } = await supabase
        .from('profiles')
        .update({ avatar_url: null })
        .eq('id', user.id);

      if (error) {
        showToast(error.message, 'error');
        return;
      }

      setAvatarLoadError(false);
      await refreshProfile();
      showToast('Profile picture removed.', 'info');
    } finally {
      setRemovingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !profile) return;

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      showToast('Full name must be between 2 and 80 characters.', 'error');
      return;
    }

    let parsedPercentile: number | null = null;
    if (targetPercentile.trim() !== '') {
      const num = Number(targetPercentile);
      if (!Number.isFinite(num) || num < 0 || num > 100) {
        showToast('Target percentile must be between 0 and 100.', 'error');
        return;
      }
      parsedPercentile = Math.round(num * 100) / 100;
    }

    const parsedHours = Number(dailyHours);
    if (!Number.isFinite(parsedHours) || parsedHours < 1 || parsedHours > 16) {
      showToast('Daily study hours must be between 1 and 16.', 'error');
      return;
    }

    const prepPreferences: StudentPrepPreferences = {
      daily_study_hours: parsedHours,
      preferred_shift: preferredShift,
      exam_session_target: examSessionTarget,
      focus_subject: focusSubject,
      study_mode: studyMode,
    };

    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: trimmedName,
        target_exam: targetExam,
        target_year: targetYear ? Number(targetYear) : 2027,
        target_percentile: parsedPercentile,
        prep_preferences: prepPreferences,
        profile_completed: true,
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
    showToast('Profile and preparation preferences saved!', 'success');
  };

  const stats = useMemo(() => {
    const totalTests = results.length;
    const totalScore = results.reduce((s, r) => s + Number(r.total_score), 0);
    const totalMax = results.reduce((s, r) => s + Number(r.max_marks), 0);
    const highestScore =
      totalTests > 0 ? Math.max(...results.map((r) => Number(r.total_score))) : 0;
    const latestScore = totalTests > 0 ? Number(results[0].total_score) : 0;
    const latestMax = totalTests > 0 ? Number(results[0].max_marks) : 0;
    const avgScore = totalTests > 0 ? Math.round((totalScore / totalTests) * 10) / 10 : 0;

    const totalCorrect = results.reduce((s, r) => s + r.correct_count, 0);
    const totalIncorrect = results.reduce((s, r) => s + r.incorrect_count, 0);
    const totalAttempted = totalCorrect + totalIncorrect;
    const overallAccuracy =
      totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 1000) / 10 : 0;

    return {
      totalTests,
      totalScore,
      totalMax,
      highestScore,
      latestScore,
      latestMax,
      avgScore,
      totalAttempted,
      overallAccuracy,
    };
  }, [results]);

  const subjectStats = useMemo<SubjectStat[]>(() => {
    const agg: Record<string, { score: number; maxMarks: number; correct: number; incorrect: number; unattempted: number }> = {};
    for (const r of results) {
      for (const [subj, data] of Object.entries(r.subject_breakdown || {})) {
        if (!agg[subj]) {
          agg[subj] = { score: 0, maxMarks: 0, correct: 0, incorrect: 0, unattempted: 0 };
        }
        agg[subj].score += Number(data.score || 0);
        agg[subj].maxMarks += Number(data.max_marks || 0);
        agg[subj].correct += Number(data.correct || 0);
        agg[subj].incorrect += Number(data.incorrect || 0);
        agg[subj].unattempted += Number(data.unattempted || 0);
      }
    }

    return Object.entries(agg)
      .map(([subject, d]) => {
        const attempted = d.correct + d.incorrect;
        return {
          subject,
          ...d,
          accuracy: attempted > 0 ? Math.round((d.correct / attempted) * 1000) / 10 : 0,
        };
      })
      .sort((a, b) => a.subject.localeCompare(b.subject));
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
    (user?.user_metadata?.name as string | undefined) ||
    profile?.email ||
    'Aspirant';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  const accountStatus = profile?.account_status ?? 'active';
  const avatarUrl = !avatarLoadError ? profile?.avatar_url : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Profile Header Card */}
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1.25rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', width: 76, height: 76, flexShrink: 0 }}>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                onError={() => setAvatarLoadError(true)}
                style={{
                  width: 76,
                  height: 76,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '2.5px solid var(--accent-primary)',
                  display: 'block',
                }}
              />
            ) : (
              <div
                style={{
                  width: 76,
                  height: 76,
                  borderRadius: '50%',
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-on)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.6rem',
                  fontWeight: 700,
                  border: '2.5px solid var(--accent-soft)',
                }}
              >
                {initials || <User size={30} />}
              </div>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              title={avatarUrl ? 'Replace profile picture' : 'Upload profile picture'}
              aria-label={avatarUrl ? 'Replace profile picture' : 'Upload profile picture'}
              style={{
                position: 'absolute',
                bottom: -2,
                right: -2,
                width: 28,
                height: 28,
                borderRadius: '50%',
                border: '2px solid var(--bg-surface-elevated)',
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-on)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: uploadingAvatar ? 'wait' : 'pointer',
              }}
            >
              <Camera size={14} />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleAvatarUpload}
              style={{ display: 'none' }}
            />
          </div>

          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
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
              <span
                className={`badge ${
                  accountStatus === 'active'
                    ? 'badge-success'
                    : accountStatus === 'suspended'
                    ? 'badge-danger'
                    : 'badge-warning'
                }`}
                style={{ textTransform: 'capitalize' }}
              >
                {accountStatus}
              </span>
            </div>

            <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              {profile?.email || user?.email}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginTop: '0.45rem', fontSize: '0.8rem' }}>
              {profile?.student_id && (
                <button
                  type="button"
                  onClick={handleCopyStudentId}
                  className="badge badge-info"
                  style={{ cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace' }}
                  title="Copy Student ID"
                >
                  ID: {profile.student_id}
                  {copiedId ? <Check size={12} /> : <Copy size={12} />}
                </button>
              )}
              <span className="badge badge-neutral">
                <Target size={12} /> {profile?.target_exam || `JEE Main ${profile?.target_year ?? 2027}`}
              </span>
              {profile?.target_percentile !== null && profile?.target_percentile !== undefined && (
                <span className="badge badge-success">
                  Goal: {profile.target_percentile}%ile
                </span>
              )}
              {profile?.created_at && (
                <span style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  <Clock size={12} /> Joined {new Date(profile.created_at).toLocaleDateString()}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.65rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
              >
                <Camera size={14} />
                <span>{uploadingAvatar ? 'Uploading...' : avatarUrl ? 'Change Photo' : 'Upload Photo'}</span>
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--status-danger)' }}
                  onClick={handleRemoveAvatar}
                  disabled={removingAvatar}
                >
                  <Trash2 size={14} />
                  <span>{removingAvatar ? 'Removing...' : 'Remove'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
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

      {/* Real Student Statistics Grid */}
      <div className="grid-3">
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <History size={14} /> Mock Tests Completed
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {loadingStats ? '—' : stats.totalTests}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Award size={14} /> Highest Score
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {loadingStats ? '—' : stats.totalTests > 0 ? stats.highestScore : '—'}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <TrendingUp size={14} /> Average Score
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {loadingStats ? '—' : stats.totalTests > 0 ? stats.avgScore : '—'}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Clock size={14} /> Latest Mock Score
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {loadingStats ? '—' : stats.totalTests > 0 ? `${stats.latestScore} / ${stats.latestMax}` : '—'}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <BookOpen size={14} /> Questions Attempted
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {loadingStats ? '—' : stats.totalAttempted}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Target size={14} /> Overall Accuracy
          </div>
          <div className="tabular-nums" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '0.25rem' }}>
            {loadingStats ? '—' : stats.totalAttempted > 0 ? `${stats.overallAccuracy}%` : '—'}
          </div>
        </div>
      </div>

      {/* Subject-wise Performance */}
      <div className="card">
        <div className="card-header">
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <BookOpen size={17} style={{ color: 'var(--accent-primary)' }} /> Subject-wise Performance
          </h3>
          <Link to="/analytics" style={{ fontSize: '0.85rem' }}>Full analytics</Link>
        </div>
        {loadingStats ? (
          <div className="grid-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ height: '5rem' }} />
            ))}
          </div>
        ) : subjectStats.length === 0 ? (
          <p style={{ fontSize: '0.88rem', margin: 0 }}>
            Complete a mock test to view your real Physics, Chemistry, and Mathematics accuracy and scores.
          </p>
        ) : (
          <div className="grid-3">
            {subjectStats.map((s) => {
              const pct = s.maxMarks > 0 ? Math.max(0, Math.min(1, s.score / s.maxMarks)) : 0;
              return (
                <div
                  key={s.subject}
                  style={{
                    padding: '0.9rem 1rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.95rem' }}>{s.subject}</strong>
                    <span
                      className={`badge ${
                        s.accuracy >= 75
                          ? 'badge-success'
                          : s.accuracy >= 50
                          ? 'badge-warning'
                          : 'badge-danger'
                      }`}
                    >
                      {s.accuracy}% acc
                    </span>
                  </div>
                  <div className="tabular-nums" style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    Score: <strong>{s.score}</strong> / {s.maxMarks}
                  </div>
                  <div style={{ height: 7, borderRadius: 999, backgroundColor: 'var(--bg-muted)', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: '100%',
                        backgroundColor: 'var(--accent-primary)',
                        transformOrigin: 'left center',
                        transform: `scaleX(${pct}) translateZ(0)`,
                        transition: 'transform var(--dur-normal) var(--ease-snappy)',
                      }}
                    />
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {s.correct} correct &middot; {s.incorrect} incorrect &middot; {s.unattempted} skipped
                  </div>
                </div>
              );
            })}
          </div>
        )}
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

      {/* Edit Profile & Preferences + Recent Test History */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Sliders size={17} style={{ color: 'var(--accent-primary)' }} /> Edit Profile &amp; Preferences
            </h3>
          </div>
          <form onSubmit={handleSave}>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="prof-student-id">Student ID</label>
                <input
                  id="prof-student-id"
                  className="form-input mono"
                  value={profile?.student_id ?? 'Auto-assigned'}
                  disabled
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-status">Account Status</label>
                <input
                  id="prof-status"
                  className="form-input"
                  value={accountStatus.charAt(0).toUpperCase() + accountStatus.slice(1)}
                  disabled
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-email">Email Address</label>
              <input id="prof-email" className="form-input" value={profile?.email ?? user?.email ?? ''} disabled />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-name">Full Name</label>
              <input
                id="prof-name"
                className="form-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                minLength={2}
                maxLength={80}
                required
              />
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="prof-exam">Exam Target</label>
                <select
                  id="prof-exam"
                  className="form-select"
                  value={targetExam}
                  onChange={(e) => setTargetExam(e.target.value)}
                >
                  <option value="JEE Main 2027">JEE Main 2027</option>
                  <option value="JEE Main + Advanced 2027">JEE Main + Advanced 2027</option>
                  <option value="JEE Main 2026">JEE Main 2026</option>
                  <option value="JEE Main 2028">JEE Main 2028</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prof-percentile">Target Percentile</label>
                <input
                  id="prof-percentile"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  className="form-input"
                  placeholder="e.g. 99.5"
                  value={targetPercentile}
                  onChange={(e) => setTargetPercentile(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="prof-year">Target Year</label>
                <select
                  id="prof-year"
                  className="form-select"
                  value={targetYear}
                  onChange={(e) => setTargetYear(e.target.value)}
                >
                  <option value="2026">2026</option>
                  <option value="2027">2027</option>
                  <option value="2028">2028</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prof-hours">Daily Study Hours</label>
                <input
                  id="prof-hours"
                  type="number"
                  min="1"
                  max="16"
                  className="form-input"
                  value={dailyHours}
                  onChange={(e) => setDailyHours(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="prof-shift">Preferred Study Shift</label>
                <select
                  id="prof-shift"
                  className="form-select"
                  value={preferredShift}
                  onChange={(e) => setPreferredShift(e.target.value as StudentPrepPreferences['preferred_shift'])}
                >
                  <option value="morning">Morning</option>
                  <option value="afternoon">Afternoon</option>
                  <option value="evening">Evening</option>
                  <option value="night">Night</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prof-session">Exam Session Target</label>
                <select
                  id="prof-session"
                  className="form-select"
                  value={examSessionTarget}
                  onChange={(e) => setExamSessionTarget(e.target.value as StudentPrepPreferences['exam_session_target'])}
                >
                  <option value="jan_2027">Session 1 (Jan 2027)</option>
                  <option value="apr_2027">Session 2 (Apr 2027)</option>
                  <option value="both">Both Sessions</option>
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="prof-focus">Focus Subject</label>
                <select
                  id="prof-focus"
                  className="form-select"
                  value={focusSubject}
                  onChange={(e) => setFocusSubject(e.target.value as StudentPrepPreferences['focus_subject'])}
                >
                  <option value="Balanced">Balanced (PCM)</option>
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Mathematics">Mathematics</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prof-mode">Study Mode</label>
                <select
                  id="prof-mode"
                  className="form-select"
                  value={studyMode}
                  onChange={(e) => setStudyMode(e.target.value as StudentPrepPreferences['study_mode'])}
                >
                  <option value="self_study">Self-Study</option>
                  <option value="coaching">Coaching</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile & Preferences'}
            </button>
          </form>
        </div>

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
                  {results.slice(0, 6).map((r) => (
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
      </div>
    </div>
  );
};
