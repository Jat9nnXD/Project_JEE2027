import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { PracticeEngine } from '../components/PracticeEngine';
import type { Chapter, Question, Subject } from '../types/database';

export const ChapterPracticePage: React.FC = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterCounts, setChapterCounts] = useState<Record<string, number>>({});
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [selectedChapterId, setSelectedChapterId] = useState<string>('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      return;
    }
    client
      .from('subjects')
      .select('*')
      .order('display_order')
      .then(({ data }) => {
        const list = (data as Subject[]) ?? [];
        setSubjects(list);
        if (list.length > 0) setSelectedSubjectId(list[0].id);
        else setLoading(false);
      });
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client || !selectedSubjectId) return;

    Promise.all([
      client
        .from('chapters')
        .select('*')
        .eq('subject_id', selectedSubjectId)
        .order('display_order'),
      client
        .from('questions')
        .select('chapter_id')
        .eq('subject_id', selectedSubjectId)
        .eq('is_archived', false),
    ]).then(([chapRes, qRes]) => {
      const list = (chapRes.data as Chapter[]) ?? [];
      const counts: Record<string, number> = {};
      for (const row of (qRes.data as Array<{ chapter_id: string | null }>) ?? []) {
        if (row.chapter_id) {
          counts[row.chapter_id] = (counts[row.chapter_id] ?? 0) + 1;
        }
      }
      setChapters(list);
      setChapterCounts(counts);

      // Default to first chapter that has questions, or first chapter
      const firstWithQs = list.find((c) => (counts[c.id] ?? 0) > 0);
      setSelectedChapterId(firstWithQs?.id ?? list[0]?.id ?? '');
    });
  }, [selectedSubjectId]);

  useEffect(() => {
    const client = supabase;
    if (!client || !selectedChapterId) {
      setQuestions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    client
      .from('questions')
      .select('*, subject:subjects(name), chapter:chapters(name), options:question_options(*)')
      .eq('chapter_id', selectedChapterId)
      .eq('is_archived', false)
      .limit(50)
      .then(({ data }) => {
        setQuestions((data as Question[]) ?? []);
        setLoading(false);
      });
  }, [selectedChapterId]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1>Chapter-wise Practice</h1>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>
          Focus on individual JEE Main 2027 syllabus chapters across Physics, Chemistry, and Mathematics.
        </p>
      </div>

      <div className="card">
        <div className="grid-2">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="chap-subject" className="form-label">Subject</label>
            <select
              id="chap-subject"
              className="form-select"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="chap-select" className="form-label">Chapter</label>
            <select
              id="chap-select"
              className="form-select"
              value={selectedChapterId}
              onChange={(e) => setSelectedChapterId(e.target.value)}
            >
              {chapters.map((c) => {
                const count = chapterCounts[c.id] ?? 0;
                return (
                  <option key={c.id} value={c.id}>
                    {c.name} ({count} {count === 1 ? 'Q' : 'Qs'})
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      </div>

      <PracticeEngine
        questions={questions}
        loading={loading}
        emptyMessage="No questions available in this chapter yet."
      />
    </div>
  );
};
