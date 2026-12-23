import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { Question, Test, TestCategory } from '../../types/database';

export const TestManagementPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [tests, setTests] = useState<Test[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<string>('');
  const [selectedQIds, setSelectedQIds] = useState<string[]>([]);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TestCategory>('full_mock');
  const [examYear, setExamYear] = useState('2025');
  const [session, setSession] = useState('Session 1');
  const [shift, setShift] = useState('Shift 1');
  const [durationMinutes, setDurationMinutes] = useState('180');
  const [totalMarks, setTotalMarks] = useState('300');

  const loadAll = async () => {
    if (!supabase) return;
    const [{ data: tData }, { data: qData }] = await Promise.all([
      supabase.from('tests').select('*').order('created_at', { ascending: false }),
      supabase.from('questions').select('*, subject:subjects(name)').eq('is_archived', false).limit(100),
    ]);
    setTests((tData as Test[]) ?? []);
    setQuestions((qData as Question[]) ?? []);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !user) return;
    const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    const { data, error } = await supabase
      .from('tests')
      .insert({
        title: title.trim(),
        slug,
        category,
        exam_year: examYear ? Number(examYear) : null,
        session: session.trim(),
        shift: shift.trim(),
        duration_minutes: Number(durationMinutes) || 180,
        total_marks: Number(totalMarks) || 300,
        total_questions: 0,
        created_by: user.id,
      })
      .select()
      .single();

    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setTitle('');
    showToast('Test created', 'success');
    if (data) setSelectedTestId(data.id);
    loadAll();
  };

  const togglePublish = async (t: Test) => {
    if (!supabase) return;
    const { error } = await supabase
      .from('tests')
      .update({ is_published: !t.is_published })
      .eq('id', t.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast(t.is_published ? 'Test unpublished' : 'Test published', 'success');
    loadAll();
  };

  const handleAttachQuestions = async () => {
    if (!supabase || !selectedTestId || selectedQIds.length === 0) return;
    const selectedQs = questions.filter((q) => selectedQIds.includes(q.id));
    const rows = selectedQs.map((q, idx) => ({
      test_id: selectedTestId,
      question_id: q.id,
      subject_id: q.subject_id,
      section_name: q.question_type === 'numerical' ? 'Section B' : 'Section A',
      question_order: idx + 1,
      marks_positive: 4,
      marks_negative: -1,
    }));

    await supabase.from('test_questions').delete().eq('test_id', selectedTestId);
    const { error } = await supabase.from('test_questions').insert(rows);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    await supabase
      .from('tests')
      .update({ total_questions: rows.length, total_marks: rows.length * 4 })
      .eq('id', selectedTestId);

    showToast(`Attached ${rows.length} questions to test`, 'success');
    loadAll();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <h1>Test Management</h1>

      <form onSubmit={handleCreateTest} className="card">
        <h3>Create New Test</h3>
        <div className="grid-3" style={{ marginTop: '0.75rem' }}>
          <div className="form-group">
            <label className="form-label">Test Title</label>
            <input className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="JEE Main 2025 Jan 24 Shift 1" />
          </div>
          <div className="form-group">
            <label className="form-label">Category</label>
            <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value as TestCategory)}>
              <option value="full_mock">Full-Length Mock</option>
              <option value="pyq_paper">Previous Year Paper</option>
              <option value="subject_practice">Subject Test</option>
              <option value="chapter_practice">Chapter Test</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Duration (minutes)</label>
            <input className="form-input" type="number" value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Exam Year</label>
            <input className="form-input" type="number" value={examYear} onChange={(e) => setExamYear(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Session</label>
            <input className="form-input" value={session} onChange={(e) => setSession(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Shift / Total Marks</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input className="form-input" value={shift} onChange={(e) => setShift(e.target.value)} placeholder="Shift 1" />
              <input className="form-input" type="number" value={totalMarks} onChange={(e) => setTotalMarks(e.target.value)} placeholder="300" />
            </div>
          </div>
        </div>
        <button type="submit" className="btn btn-primary btn-sm">Create Test</button>
      </form>

      <div className="card">
        <h3>Configured Tests</h3>
        <div className="table-wrap" style={{ marginTop: '0.75rem' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Questions</th>
                <th>Duration</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tests.map((t) => (
                <tr key={t.id}>
                  <td><strong>{t.title}</strong></td>
                  <td>{t.category}</td>
                  <td>{t.total_questions} Qs ({t.total_marks}m)</td>
                  <td>{t.duration_minutes} min</td>
                  <td>
                    <span className={`badge ${t.is_published ? 'badge-success' : 'badge-warning'}`}>
                      {t.is_published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => togglePublish(t)}>
                      {t.is_published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedTestId(t.id)}>
                      Assign Questions
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedTestId && (
        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0 }}>Assign Questions to Selected Test</h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleAttachQuestions}>
              Save {selectedQIds.length} Selected Questions
            </button>
          </div>
          <div style={{ maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {questions.map((q) => (
              <label key={q.id} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={selectedQIds.includes(q.id)}
                  onChange={() =>
                    setSelectedQIds((prev) =>
                      prev.includes(q.id) ? prev.filter((x) => x !== q.id) : [...prev, q.id]
                    )
                  }
                />
                <span className="badge badge-neutral">{q.subject?.name}</span>
                <span>{q.statement_en.slice(0, 100)}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
