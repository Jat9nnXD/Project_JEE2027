import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { ExamReadinessPanel } from '../components/ExamReadinessPanel';
import { calculateExamReadiness, type ChapterMetaInput, type QuestionMetaInput } from '../lib/readiness';
import type { PracticeResponse, PracticeSession, QuestionDifficulty, Result } from '../types/database';

interface QuestionMeta {
  id: string;
  chapter_id: string | null;
  topic: string;
  difficulty: QuestionDifficulty | null;
  subject?: { name: string } | null;
  chapter?: { name: string } | null;
}

export const PerformanceAnalysisPage: React.FC = () => {
  const { user } = useAuth();
  const [results, setResults] = useState<Result[]>([]);
  const [practiceSessions, setPracticeSessions] = useState<PracticeSession[]>([]);
  const [practiceResponses, setPracticeResponses] = useState<PracticeResponse[]>([]);
  const [chaptersMeta, setChaptersMeta] = useState<ChapterMetaInput[]>([]);
  const [metaMap, setMetaMap] = useState<Record<string, QuestionMeta>>({});
  const [bookmarkedCount, setBookmarkedCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const client = supabase;
    if (!client || !user) {
      setLoading(false);
      return;
    }

    const load = async () => {
      setLoading(true);
      const [
        { data: resData },
        { data: psData },
        { data: prData },
        { data: chapData },
        { data: qAllData },
        { data: bmData },
      ] = await Promise.all([
        client
          .from('results')
          .select('*, test:tests(title, category)')
          .eq('user_id', user.id)
          .order('created_at', { ascending: true }),
        client
          .from('practice_sessions')
          .select('*')
          .eq('user_id', user.id)
          .order('completed_at', { ascending: false }),
        client
          .from('practice_responses')
          .select('*')
          .eq('user_id', user.id),
        client
          .from('chapters')
          .select('id, name, subject:subjects(name)')
          .order('display_order'),
        client
          .from('questions')
          .select('id, chapter_id, topic, difficulty, subject:subjects(name), chapter:chapters(name)')
          .eq('is_archived', false),
        client
          .from('bookmarks')
          .select('question_id')
          .eq('user_id', user.id),
      ]);

      setResults((resData as Result[]) ?? []);
      setPracticeSessions((psData as PracticeSession[]) ?? []);
      setPracticeResponses((prData as PracticeResponse[]) ?? []);
      setBookmarkedCount((bmData ?? []).length);

      const qRows = (qAllData as unknown as QuestionMeta[]) ?? [];
      const map: Record<string, QuestionMeta> = {};
      const qCountByChapter: Record<string, number> = {};
      for (const q of qRows) {
        map[q.id] = q;
        if (q.chapter_id) {
          qCountByChapter[q.chapter_id] = (qCountByChapter[q.chapter_id] ?? 0) + 1;
        }
      }
      setMetaMap(map);

      const chapList: ChapterMetaInput[] = (
        (chapData as unknown as Array<{ id: string; name: string; subject?: { name: string } | null }>) ?? []
      ).map((c) => ({
        id: c.id,
        name: c.name,
        subjectName: c.subject?.name || 'General',
        totalQuestions: qCountByChapter[c.id] ?? 0,
      }));
      setChaptersMeta(chapList);
      setLoading(false);
    };

    load();
  }, [user]);

  const analytics = useMemo(() => {
    const subjectAgg: Record<string, { correct: number; incorrect: number; unattempted: number; score: number; max: number }> = {};
    const diffAgg: Record<string, { correct: number; incorrect: number; time: number; count: number }> = {
      easy: { correct: 0, incorrect: 0, time: 0, count: 0 },
      medium: { correct: 0, incorrect: 0, time: 0, count: 0 },
      hard: { correct: 0, incorrect: 0, time: 0, count: 0 },
    };
    const chapAgg: Record<string, { subject: string; chapter: string; correct: number; incorrect: number }> = {};
    const topicAgg: Record<string, { subject: string; topic: string; correct: number; incorrect: number }> = {};

    for (const r of results) {
      for (const [subj, b] of Object.entries(r.subject_breakdown || {})) {
        if (!subjectAgg[subj]) {
          subjectAgg[subj] = { correct: 0, incorrect: 0, unattempted: 0, score: 0, max: 0 };
        }
        subjectAgg[subj].correct += b.correct;
        subjectAgg[subj].incorrect += b.incorrect;
        subjectAgg[subj].unattempted += b.unattempted;
        subjectAgg[subj].score += Number(b.score);
        subjectAgg[subj].max += Number(b.max_marks);
      }

      for (const qr of r.question_results ?? []) {
        const meta = metaMap[qr.question_id];
        const diff = meta?.difficulty;
        if (diff && diffAgg[diff]) {
          if (qr.status === 'correct') diffAgg[diff].correct += 1;
          else if (qr.status === 'incorrect') diffAgg[diff].incorrect += 1;
          if (qr.status === 'correct' || qr.status === 'incorrect') {
            diffAgg[diff].time += qr.time_spent_seconds || 0;
            diffAgg[diff].count += 1;
          }
        }

        if (qr.status === 'correct' || qr.status === 'incorrect') {
          const subj = meta?.subject?.name || qr.subject_name;
          const chap = meta?.chapter?.name || 'General';
          const chapKey = `${subj}::${chap}`;
          if (!chapAgg[chapKey]) chapAgg[chapKey] = { subject: subj, chapter: chap, correct: 0, incorrect: 0 };
          if (qr.status === 'correct') chapAgg[chapKey].correct += 1;
          else chapAgg[chapKey].incorrect += 1;

          const topic = meta?.topic || chap;
          const topKey = `${subj}::${topic}`;
          if (!topicAgg[topKey]) topicAgg[topKey] = { subject: subj, topic, correct: 0, incorrect: 0 };
          if (qr.status === 'correct') topicAgg[topKey].correct += 1;
          else topicAgg[topKey].incorrect += 1;
        }
      }
    }

    const chapters = Object.values(chapAgg).map((c) => {
      const att = c.correct + c.incorrect;
      const accuracy = att > 0 ? Math.round((c.correct / att) * 100) : 0;
      const classification =
        accuracy >= 75 ? 'Strong' : accuracy >= 50 ? 'Moderate' : 'Needs Improvement';
      return { ...c, attempted: att, accuracy, classification };
    });

    const topics = Object.values(topicAgg).map((t) => {
      const att = t.correct + t.incorrect;
      const accuracy = att > 0 ? Math.round((t.correct / att) * 100) : 0;
      return { ...t, attempted: att, accuracy };
    });

    return {
      subjectAgg,
      diffAgg,
      strongestChapters: [...chapters].sort((a, b) => b.accuracy - a.accuracy).slice(0, 5),
      weakestChapters: [...chapters].sort((a, b) => a.accuracy - b.accuracy).slice(0, 5),
      chapters,
      mostIncorrectTopics: [...topics].filter((t) => t.incorrect > 0).sort((a, b) => b.incorrect - a.incorrect).slice(0, 6),
    };
  }, [metaMap, results]);

  const readinessReport = useMemo(() => {
    const qMetaInput: Record<string, QuestionMetaInput> = {};
    for (const [id, q] of Object.entries(metaMap)) {
      qMetaInput[id] = {
        id,
        subjectName: q.subject?.name || 'General',
        chapterId: q.chapter_id,
        chapterName: q.chapter?.name || 'General',
        difficulty: q.difficulty,
      };
    }
    return calculateExamReadiness({
      results,
      practiceSessions,
      practiceResponses,
      chapters: chaptersMeta,
      questionMeta: qMetaInput,
      bookmarkedIncorrectCount: bookmarkedCount,
    });
  }, [bookmarkedCount, chaptersMeta, metaMap, practiceResponses, practiceSessions, results]);

  if (loading) {
    return (
      <div className="card">
        <div className="skeleton" style={{ height: '2rem', width: '40%' }} />
      </div>
    );
  }

  const totalAttemptedQs = results.reduce((s, r) => s + r.correct_count + r.incorrect_count, 0);
  const totalTime = results.reduce((s, r) => s + r.time_spent_seconds, 0);
  const avgTimePerQ = totalAttemptedQs > 0 ? Math.round(totalTime / totalAttemptedQs) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1>Performance Analytics &amp; Exam Readiness</h1>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>
          Transparent Exam Readiness Score combined with mock-test and chapter-wise practice analytics.
        </p>
      </div>

      <ExamReadinessPanel report={readinessReport} />

      {results.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
          <p style={{ margin: 0 }}>Complete at least one mock test to view detailed mock-test tag analytics below.</p>
        </div>
      ) : (
        <>
          <div className="grid-3">
            <div className="card">
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Evaluated Attempts</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{results.length}</div>
            </div>
            <div className="card">
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Avg Time / Attempted Question</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{avgTimePerQ}s</div>
            </div>
            <div className="card">
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Latest Accuracy</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>
                {results[results.length - 1].accuracy_percent}%
              </div>
            </div>
          </div>

          {/* Accuracy & Avg Time by Difficulty */}
          <div className="card">
            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.85rem' }}>Accuracy &amp; Time by Difficulty</h2>
            <div className="grid-3">
              {(['easy', 'medium', 'hard'] as const).map((diff) => {
                const d = analytics.diffAgg[diff];
                const att = d.correct + d.incorrect;
                const acc = att > 0 ? Math.round((d.correct / att) * 100) : null;
                const avgT = d.count > 0 ? Math.round(d.time / d.count) : 0;
                return (
                  <div key={diff} style={{ padding: '0.85rem', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <span className={`badge badge-${diff}`} style={{ textTransform: 'capitalize' }}>{diff}</span>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{att} Attempted</span>
                    </div>
                    <div style={{ fontSize: '1.3rem', fontWeight: 700 }}>
                      {acc !== null ? `${acc}%` : '—'}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Avg Time: {avgT}s / question
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Subject-wise Accuracy */}
          <div className="card">
            <h2 style={{ fontSize: '1.1rem', marginBottom: '0.85rem' }}>Subject-wise Performance</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Cumulative Score</th>
                    <th>Correct</th>
                    <th>Incorrect</th>
                    <th>Unattempted</th>
                    <th>Accuracy</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(analytics.subjectAgg).map(([subj, d]) => {
                    const att = d.correct + d.incorrect;
                    const acc = att > 0 ? Math.round((d.correct / att) * 1000) / 10 : 0;
                    return (
                      <tr key={subj}>
                        <td><strong>{subj}</strong></td>
                        <td>{d.score} / {d.max}</td>
                        <td style={{ color: 'var(--status-success)' }}>{d.correct}</td>
                        <td style={{ color: 'var(--status-danger)' }}>{d.incorrect}</td>
                        <td>{d.unattempted}</td>
                        <td><strong>{acc}%</strong></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Chapter Accuracy & Most Frequently Incorrect Topics */}
          <div className="grid-2">
            <div className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>Chapter Accuracy Breakdown</h2>
              {analytics.chapters.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.88rem' }}>No chapter-tagged attempts yet.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Chapter</th>
                        <th>Accuracy</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.chapters.map((c) => (
                        <tr key={`${c.subject}-${c.chapter}`}>
                          <td>
                            <strong>{c.chapter}</strong>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{c.subject}</div>
                          </td>
                          <td>{c.accuracy}% ({c.correct}/{c.attempted})</td>
                          <td>
                            <span
                              className={`badge ${
                                c.classification === 'Strong'
                                  ? 'badge-success'
                                  : c.classification === 'Moderate'
                                  ? 'badge-warning'
                                  : 'badge-danger'
                              }`}
                            >
                              {c.classification}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>Most Frequently Incorrect Topics</h2>
              {analytics.mostIncorrectTopics.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.88rem' }}>No incorrect topic attempts recorded yet.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Topic</th>
                        <th>Incorrect</th>
                        <th>Accuracy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.mostIncorrectTopics.map((t) => (
                        <tr key={`${t.subject}-${t.topic}`}>
                          <td>
                            <strong>{t.topic}</strong>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t.subject}</div>
                          </td>
                          <td style={{ color: 'var(--status-danger)', fontWeight: 600 }}>{t.incorrect}</td>
                          <td>{t.accuracy}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
