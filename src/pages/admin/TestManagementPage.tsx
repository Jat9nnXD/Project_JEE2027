import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Eye, Plus, Upload, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { MathText } from '../../components/MathText';
import type { Question, Subject, Test, TestCategory, TestQuestion } from '../../types/database';

const REQUIRED_MCQ_PER_SUBJECT = 20;
const REQUIRED_NUM_PER_SUBJECT = 5;

export const TestManagementPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [tests, setTests] = useState<Test[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<string>('');
  const [selectedQIds, setSelectedQIds] = useState<string[]>([]);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TestCategory>('full_mock');
  const [examYear, setExamYear] = useState('2027');
  const [session, setSession] = useState('Session 1');
  const [shift, setShift] = useState('Shift 1');
  const [durationMinutes, setDurationMinutes] = useState('180');
  const [totalMarks, setTotalMarks] = useState('300');
  const [marksPositive, setMarksPositive] = useState('4');
  const [marksNegative, setMarksNegative] = useState('-1');

  // Preview state
  const [previewTest, setPreviewTest] = useState<Test | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<TestQuestion[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const loadAll = async () => {
    if (!supabase) return;
    const [{ data: tData }, { data: sData }, { data: qData }] = await Promise.all([
      supabase.from('tests').select('*').order('created_at', { ascending: false }),
      supabase.from('subjects').select('*').order('display_order'),
      supabase
        .from('questions')
        .select('*, subject:subjects(name, code)')
        .eq('is_archived', false)
        .order('created_at', { ascending: false })
        .limit(500),
    ]);
    setTests((tData as Test[]) ?? []);
    setSubjects((sData as Subject[]) ?? []);
    setQuestions((qData as Question[]) ?? []);
  };

  useEffect(() => {
    loadAll();
  }, []);

  // 75-Question Full-Length Mock Availability Matrix
  const availability = useMemo(() => {
    const rows = subjects.map((subj) => {
      const subjQs = questions.filter((q) => q.subject_id === subj.id);
      const mcqs = subjQs.filter((q) => q.question_type !== 'numerical');
      const nums = subjQs.filter((q) => q.question_type === 'numerical');
      const missingMcq = Math.max(0, REQUIRED_MCQ_PER_SUBJECT - mcqs.length);
      const missingNum = Math.max(0, REQUIRED_NUM_PER_SUBJECT - nums.length);
      return {
        subject: subj,
        mcqCount: mcqs.length,
        numCount: nums.length,
        missingMcq,
        missingNum,
        mcqs,
        nums,
      };
    });
    const totalMissing = rows.reduce((s, r) => s + r.missingMcq + r.missingNum, 0);
    const totalAvailable = questions.length;
    return { rows, totalMissing, totalAvailable, isReadyFor75: rows.length === 3 && totalMissing === 0 };
  }, [questions, subjects]);

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !user) return;
    const pos = Number(marksPositive) || 4;
    const neg = Number(marksNegative) ?? -1;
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
        marking_scheme: {
          mcq_single: { correct: pos, incorrect: neg },
          mcq_multi: { correct: pos, incorrect: neg },
          numerical: { correct: pos, incorrect: neg },
        },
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

  const handleAutoBuild75Mock = async () => {
    if (!supabase || !user || !availability.isReadyFor75) return;
    const mockTitle = `JEE Main Paper 1 Full-Length Mock (${new Date().toLocaleDateString()})`;
    const slug = `jee-main-full-mock-${Date.now().toString(36)}`;

    const { data: testData, error: testErr } = await supabase
      .from('tests')
      .insert({
        title: mockTitle,
        slug,
        category: 'full_mock',
        exam_year: 2027,
        session: 'Full Mock',
        duration_minutes: 180,
        total_marks: 300,
        total_questions: 75,
        subject_distribution: { Physics: 25, Chemistry: 25, Mathematics: 25 },
        marking_scheme: {
          mcq_single: { correct: 4, incorrect: -1 },
          numerical: { correct: 4, incorrect: -1 },
        },
        is_published: false,
        created_by: user.id,
      })
      .select()
      .single();

    if (testErr || !testData) {
      showToast(testErr?.message || 'Failed to create full-length mock', 'error');
      return;
    }

    const tqRows: Array<Record<string, unknown>> = [];
    let order = 1;
    for (const row of availability.rows) {
      for (const q of row.mcqs.slice(0, REQUIRED_MCQ_PER_SUBJECT)) {
        tqRows.push({
          test_id: testData.id,
          question_id: q.id,
          subject_id: q.subject_id,
          section_name: 'Section A',
          question_order: order++,
          marks_positive: 4,
          marks_negative: -1,
        });
      }
      for (const q of row.nums.slice(0, REQUIRED_NUM_PER_SUBJECT)) {
        tqRows.push({
          test_id: testData.id,
          question_id: q.id,
          subject_id: q.subject_id,
          section_name: 'Section B',
          question_order: order++,
          marks_positive: 4,
          marks_negative: -1,
        });
      }
    }

    const { error: tqErr } = await supabase.from('test_questions').insert(tqRows);
    if (tqErr) {
      showToast(tqErr.message, 'error');
      return;
    }

    showToast('75-Question Full-Length Mock created as Draft. Preview before publishing!', 'success');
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
    const pos = Number(marksPositive) || 4;
    const neg = Number(marksNegative) ?? -1;
    const selectedQs = questions.filter((q) => selectedQIds.includes(q.id));
    const rows = selectedQs.map((q, idx) => ({
      test_id: selectedTestId,
      question_id: q.id,
      subject_id: q.subject_id,
      section_name: q.question_type === 'numerical' ? 'Section B' : 'Section A',
      question_order: idx + 1,
      marks_positive: pos,
      marks_negative: neg,
    }));

    await supabase.from('test_questions').delete().eq('test_id', selectedTestId);
    const { error } = await supabase.from('test_questions').insert(rows);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    await supabase
      .from('tests')
      .update({ total_questions: rows.length, total_marks: rows.length * pos })
      .eq('id', selectedTestId);

    showToast(`Attached ${rows.length} questions to test`, 'success');
    loadAll();
  };

  const openPreview = async (t: Test) => {
    if (!supabase) return;
    setPreviewTest(t);
    setPreviewIndex(0);
    setLoadingPreview(true);
    const { data } = await supabase
      .from('test_questions')
      .select('*, subject:subjects(*), question:questions(*, options:question_options(*))')
      .eq('test_id', t.id)
      .order('question_order', { ascending: true });
    setPreviewQuestions((data as TestQuestion[]) ?? []);
    setLoadingPreview(false);
  };

  const filteredQuestions =
    subjectFilter === 'all'
      ? questions
      : questions.filter((q) => q.subject_id === subjectFilter);

  const activePreviewQ = previewQuestions[previewIndex];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <h1>Test Management</h1>

      {/* 75-Question Full-Length Mock Availability Check */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 style={{ margin: 0 }}>NTA 75-Question Full-Length Mock Availability</h3>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.85rem' }}>
              Requires 20 Section A (MCQ) + 5 Section B (Numerical) per subject (75 questions, 300 marks, 180 mins).
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link to="/admin/questions/new" className="btn btn-secondary btn-sm">
              <Plus size={14} /> Add Question
            </Link>
            <Link to="/admin/questions/import" className="btn btn-secondary btn-sm">
              <Upload size={14} /> Bulk Import
            </Link>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!availability.isReadyFor75}
              onClick={handleAutoBuild75Mock}
            >
              Auto-Build 75-Q Mock
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Section A (MCQ)</th>
                <th>Section B (Numerical)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {availability.rows.map((r) => (
                <tr key={r.subject.id}>
                  <td><strong>{r.subject.name}</strong></td>
                  <td>
                    {r.mcqCount} / {REQUIRED_MCQ_PER_SUBJECT}
                    {r.missingMcq > 0 && (
                      <span style={{ color: 'var(--status-danger)', marginLeft: '0.4rem', fontSize: '0.82rem' }}>
                        (Missing {r.missingMcq})
                      </span>
                    )}
                  </td>
                  <td>
                    {r.numCount} / {REQUIRED_NUM_PER_SUBJECT}
                    {r.missingNum > 0 && (
                      <span style={{ color: 'var(--status-danger)', marginLeft: '0.4rem', fontSize: '0.82rem' }}>
                        (Missing {r.missingNum})
                      </span>
                    )}
                  </td>
                  <td>
                    {r.missingMcq === 0 && r.missingNum === 0 ? (
                      <span className="badge badge-success"><CheckCircle2 size={12} /> Ready (25/25)</span>
                    ) : (
                      <span className="badge badge-warning">
                        <AlertTriangle size={12} /> Missing {r.missingMcq + r.missingNum}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Test Form */}
      <form onSubmit={handleCreateTest} className="card">
        <h3>Create Custom / Mock Test</h3>
        <div className="grid-3" style={{ marginTop: '0.75rem' }}>
          <div className="form-group">
            <label className="form-label">Test Title</label>
            <input className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="JEE Main 2027 Full Mock" />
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
            <label className="form-label">Exam Year &amp; Session</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input className="form-input" type="number" value={examYear} onChange={(e) => setExamYear(e.target.value)} />
              <input className="form-input" value={session} onChange={(e) => setSession(e.target.value)} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Shift / Total Marks</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input className="form-input" value={shift} onChange={(e) => setShift(e.target.value)} placeholder="Shift 1" />
              <input className="form-input" type="number" value={totalMarks} onChange={(e) => setTotalMarks(e.target.value)} placeholder="300" />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Marking (+Correct / -Wrong)</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input className="form-input" type="number" value={marksPositive} onChange={(e) => setMarksPositive(e.target.value)} placeholder="4" />
              <input className="form-input" type="number" value={marksNegative} onChange={(e) => setMarksNegative(e.target.value)} placeholder="-1" />
            </div>
          </div>
        </div>
        <button type="submit" className="btn btn-primary btn-sm">Create Test</button>
      </form>

      {/* Configured Tests */}
      <div className="card">
        <h3>Configured Tests ({tests.length})</h3>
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
                  <td style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openPreview(t)}>
                      <Eye size={14} /> Preview
                    </button>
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

      {/* Manual Question Assignment */}
      {selectedTestId && (
        <div className="card">
          <div className="card-header">
            <h3 style={{ margin: 0 }}>Assign Questions Manually</h3>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <select
                className="form-select"
                style={{ width: 'auto' }}
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
              >
                <option value="all">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleAttachQuestions}>
                Save {selectedQIds.length} Selected Questions
              </button>
            </div>
          </div>
          <div style={{ maxHeight: '320px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {filteredQuestions.map((q) => (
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
                <span className="badge badge-info">{q.question_type}</span>
                <span>{q.statement_en.slice(0, 100)}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Exam Preview Modal */}
      {previewTest && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-dialog" style={{ maxWidth: '760px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', paddingBottom: '0.6rem', borderBottom: '1px solid var(--border-subtle)' }}>
              <div>
                <span className="badge badge-info">Admin Pre-Publish Exam Preview</span>
                <h2 style={{ margin: '0.25rem 0 0 0', fontSize: '1.15rem' }}>{previewTest.title}</h2>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreviewTest(null)} aria-label="Close preview">
                <X size={18} />
              </button>
            </div>

            {loadingPreview ? (
              <p>Loading exam preview...</p>
            ) : previewQuestions.length === 0 ? (
              <p>No questions attached to this test yet.</p>
            ) : activePreviewQ ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                  <div>
                    <strong>Q{activePreviewQ.question_order} of {previewQuestions.length}</strong> •{' '}
                    <span>{activePreviewQ.subject?.name}</span> •{' '}
                    <span className="badge badge-neutral">{activePreviewQ.section_name}</span>
                  </div>
                  <span>+{activePreviewQ.marks_positive} / {activePreviewQ.marks_negative}</span>
                </div>

                <div style={{ padding: '0.85rem', backgroundColor: 'var(--bg-surface)', borderRadius: 'var(--radius-sm)' }}>
                  <MathText text={activePreviewQ.question?.statement_en ?? ''} />
                </div>

                {activePreviewQ.question?.question_type !== 'numerical' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {(activePreviewQ.question?.options ?? [])
                      .slice()
                      .sort((a, b) => a.display_order - b.display_order)
                      .map((opt) => (
                        <div key={opt.option_label} style={{ padding: '0.5rem 0.75rem', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)' }}>
                          <strong>({opt.option_label})</strong> <MathText text={opt.option_text_en} />
                        </div>
                      ))}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.75rem', borderTop: '1px solid var(--border-subtle)' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={previewIndex === 0}
                    onClick={() => setPreviewIndex((i) => i - 1)}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={previewIndex >= previewQuestions.length - 1}
                    onClick={() => setPreviewIndex((i) => i + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
