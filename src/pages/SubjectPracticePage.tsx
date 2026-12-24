import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { PracticeEngine } from '../components/PracticeEngine';
import type { Question, Subject } from '../types/database';

export const SubjectPracticePage: React.FC = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase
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
    if (!supabase || !selectedSubjectId) return;
    setLoading(true);
    supabase
      .from('questions')
      .select('*, subject:subjects(name), chapter:chapters(name), options:question_options(*)')
      .eq('subject_id', selectedSubjectId)
      .eq('is_archived', false)
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data }) => {
        setQuestions((data as Question[]) ?? []);
        setLoading(false);
      });
  }, [selectedSubjectId]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div>
        <h1>Subject-wise Practice</h1>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>
          Select Physics, Chemistry, or Mathematics to practice questions one at a time.
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        {subjects.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`btn ${selectedSubjectId === s.id ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSelectedSubjectId(s.id)}
          >
            {s.name}
          </button>
        ))}
      </div>

      <PracticeEngine
        questions={questions}
        loading={loading}
        emptyMessage="No questions available in this subject yet."
      />
    </div>
  );
};
