import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { MathText } from '../../components/MathText';
import type { Chapter, QuestionDifficulty, QuestionType, Subject, VerificationStatus } from '../../types/database';

export const QuestionFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('medium');
  const [questionType, setQuestionType] = useState<QuestionType>('mcq_single');
  const [statementEn, setStatementEn] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [examYear, setExamYear] = useState('');
  const [session, setSession] = useState('');
  const [shift, setShift] = useState('');
  const [sourceReference, setSourceReference] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('pending_verification');

  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');

  const [correctLabels, setCorrectLabels] = useState<string[]>(['A']);
  const [numericalAnswer, setNumericalAnswer] = useState('');
  const [explanationEn, setExplanationEn] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('subjects')
      .select('*')
      .order('display_order')
      .then(({ data }) => {
        const list = (data as Subject[]) ?? [];
        setSubjects(list);
        if (!isEdit && list.length > 0) setSubjectId(list[0].id);
      });
  }, [isEdit]);

  useEffect(() => {
    if (!supabase || !subjectId) return;
    supabase
      .from('chapters')
      .select('*')
      .eq('subject_id', subjectId)
      .order('display_order')
      .then(({ data }) => setChapters((data as Chapter[]) ?? []));
  }, [subjectId]);

  useEffect(() => {
    if (!supabase || !id) return;
    Promise.all([
      supabase.from('questions').select('*, options:question_options(*)').eq('id', id).single(),
      supabase.from('answer_keys').select('*').eq('question_id', id).eq('is_current', true).maybeSingle(),
    ]).then(([qRes, akRes]) => {
      const q = qRes.data;
      if (q) {
        setSubjectId(q.subject_id);
        setChapterId(q.chapter_id || '');
        setTopic(q.topic || '');
        setDifficulty(q.difficulty || 'medium');
        setQuestionType(q.question_type);
        setStatementEn(q.statement_en);
        setImageUrl(q.image_url || '');
        setExamYear(q.exam_year ? String(q.exam_year) : '');
        setSession(q.session || '');
        setShift(q.shift || '');
        setSourceReference(q.source_reference || '');
        setVerificationStatus(q.verification_status);
        for (const o of q.options || []) {
          if (o.option_label === 'A') setOptA(o.option_text_en);
          if (o.option_label === 'B') setOptB(o.option_text_en);
          if (o.option_label === 'C') setOptC(o.option_text_en);
          if (o.option_label === 'D') setOptD(o.option_text_en);
        }
      }
      const ak = akRes.data;
      if (ak) {
        setCorrectLabels(ak.correct_option_labels || []);
        setNumericalAnswer(ak.numerical_answer !== null ? String(ak.numerical_answer) : '');
        setExplanationEn(ak.explanation_en || '');
      }
    });
  }, [id]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;
    const ext = file.name.split('.').pop() || 'png';
    const path = `questions/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from('question-assets').upload(path, file);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    const { data } = supabase.storage.from('question-assets').getPublicUrl(path);
    setImageUrl(data.publicUrl);
    showToast('Diagram uploaded to Supabase Storage', 'success');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !user) return;
    setSaving(true);

    const payload = {
      subject_id: subjectId,
      chapter_id: chapterId || null,
      topic: topic.trim(),
      difficulty,
      question_type: questionType,
      statement_en: statementEn.trim(),
      image_url: imageUrl.trim() || null,
      exam_year: examYear ? Number(examYear) : null,
      session: session.trim(),
      shift: shift.trim(),
      source_reference: sourceReference.trim(),
      verification_status: verificationStatus,
      ...(isEdit ? {} : { created_by: user.id }),
    };

    let qId = id;
    if (isEdit && id) {
      const { error } = await supabase.from('questions').update(payload).eq('id', id);
      if (error) {
        setSaving(false);
        showToast(error.message, 'error');
        return;
      }
    } else {
      const { data, error } = await supabase.from('questions').insert(payload).select('id').single();
      if (error || !data) {
        setSaving(false);
        showToast(error?.message || 'Failed to create question', 'error');
        return;
      }
      qId = data.id;
    }

    if (qId && questionType !== 'numerical') {
      await supabase.from('question_options').delete().eq('question_id', qId);
      const opts = [
        { option_label: 'A', option_text_en: optA, display_order: 1 },
        { option_label: 'B', option_text_en: optB, display_order: 2 },
        { option_label: 'C', option_text_en: optC, display_order: 3 },
        { option_label: 'D', option_text_en: optD, display_order: 4 },
      ].map((o) => ({ ...o, question_id: qId }));
      await supabase.from('question_options').insert(opts);
    }

    if (qId) {
      await supabase.from('answer_keys').update({ is_current: false }).eq('question_id', qId);
      const { data: revData } = await supabase
        .from('answer_keys')
        .select('revision_number')
        .eq('question_id', qId)
        .order('revision_number', { ascending: false })
        .limit(1);
      const nextRev = (revData?.[0]?.revision_number ?? 0) + 1;

      await supabase.from('answer_keys').insert({
        question_id: qId,
        revision_number: nextRev,
        correct_option_labels: questionType === 'numerical' ? [] : correctLabels,
        numerical_answer: questionType === 'numerical' && numericalAnswer ? Number(numericalAnswer) : null,
        explanation_en: explanationEn.trim(),
        source_reference: sourceReference.trim(),
        is_current: true,
        created_by: user.id,
      });

      await supabase.from('admin_audit_logs').insert({
        admin_id: user.id,
        action: isEdit ? 'EDIT_QUESTION' : 'CREATE_QUESTION',
        target_table: 'questions',
        target_id: qId,
      });
    }

    setSaving(false);
    showToast(isEdit ? 'Question updated' : 'Question created', 'success');
    navigate('/admin/questions');
  };

  return (
    <div style={{ maxWidth: '840px', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <h1>{isEdit ? 'Edit Question' : 'Add New Question'}</h1>
      <form onSubmit={handleSubmit} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="grid-3">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Subject</label>
            <select className="form-select" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} required>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Chapter</label>
            <select className="form-select" value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
              <option value="">Unspecified</option>
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Question Type</label>
            <select className="form-select" value={questionType} onChange={(e) => setQuestionType(e.target.value as QuestionType)}>
              <option value="mcq_single">MCQ Single Correct</option>
              <option value="mcq_multi">MCQ Multi Correct</option>
              <option value="numerical">Numerical</option>
            </select>
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Topic (within chapter)</label>
            <input
              className="form-input"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Mole Concept, Gauss Law"
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Difficulty</label>
            <select className="form-select" value={difficulty} onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Question Statement (supports LaTeX $...$ and $$...$$)</label>
          <textarea
            className="form-textarea"
            rows={4}
            value={statementEn}
            onChange={(e) => setStatementEn(e.target.value)}
            required
          />
          {statementEn && (
            <div style={{ marginTop: '0.5rem', padding: '0.65rem', backgroundColor: 'var(--bg-surface)', borderRadius: 'var(--radius-sm)' }}>
              <small style={{ color: 'var(--text-muted)' }}>Live Preview:</small>
              <div><MathText text={statementEn} /></div>
            </div>
          )}
        </div>

        <div className="grid-2">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Diagram Image Upload (Supabase Storage)</label>
            <input type="file" accept="image/*" className="form-input" onChange={handleImageUpload} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Image URL</label>
            <input className="form-input" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." />
          </div>
        </div>

        {questionType !== 'numerical' ? (
          <div className="grid-2">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Option A</label>
              <input className="form-input" value={optA} onChange={(e) => setOptA(e.target.value)} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Option B</label>
              <input className="form-input" value={optB} onChange={(e) => setOptB(e.target.value)} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Option C</label>
              <input className="form-input" value={optC} onChange={(e) => setOptC(e.target.value)} required />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Option D</label>
              <input className="form-input" value={optD} onChange={(e) => setOptD(e.target.value)} required />
            </div>
          </div>
        ) : (
          <div className="form-group" style={{ maxWidth: '260px', marginBottom: 0 }}>
            <label className="form-label">Correct Numerical Answer</label>
            <input className="form-input" type="number" step="any" value={numericalAnswer} onChange={(e) => setNumericalAnswer(e.target.value)} required />
          </div>
        )}

        {questionType !== 'numerical' && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Correct Option(s)</label>
            <div style={{ display: 'flex', gap: '1rem' }}>
              {['A', 'B', 'C', 'D'].map((lbl) => (
                <label key={lbl} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <input
                    type="checkbox"
                    checked={correctLabels.includes(lbl)}
                    onChange={() =>
                      setCorrectLabels((prev) =>
                        questionType === 'mcq_single'
                          ? [lbl]
                          : prev.includes(lbl)
                          ? prev.filter((x) => x !== lbl)
                          : [...prev, lbl]
                      )
                    }
                  />
                  <span>Option {lbl}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="grid-4">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Exam Year</label>
            <input className="form-input" type="number" value={examYear} onChange={(e) => setExamYear(e.target.value)} placeholder="2025" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Session</label>
            <input className="form-input" value={session} onChange={(e) => setSession(e.target.value)} placeholder="Session 1" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Shift</label>
            <input className="form-input" value={shift} onChange={(e) => setShift(e.target.value)} placeholder="Shift 1" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Verification Status</label>
            <select className="form-select" value={verificationStatus} onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus)}>
              <option value="officially_verified">Officially Verified</option>
              <option value="independently_reviewed">Independently Reviewed</option>
              <option value="pending_verification">Pending Verification</option>
              <option value="disputed">Disputed</option>
              <option value="dropped">Dropped</option>
            </select>
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Source Reference (required for auditability)</label>
          <input className="form-input" value={sourceReference} onChange={(e) => setSourceReference(e.target.value)} required placeholder="e.g. NTA JEE Main 2025 Jan 24 Shift 1 Official Paper" />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Explanation</label>
          <textarea className="form-textarea" rows={3} value={explanationEn} onChange={(e) => setExplanationEn(e.target.value)} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/admin/questions')}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Update Question' : 'Create Question'}
          </button>
        </div>
      </form>
    </div>
  );
};
