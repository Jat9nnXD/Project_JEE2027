import React, { useEffect, useState } from 'react';
import { Bookmark, CheckCircle2, XCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { MathText } from './MathText';
import { QuestionTags } from './QuestionTags';
import type { Question } from '../types/database';

interface PracticeEvaluation {
  is_correct: boolean;
  is_dropped: boolean;
  correct_option_labels: string[];
  numerical_answer: number | null;
  explanation_en: string;
  source_reference: string;
}

interface PracticeEngineProps {
  questions: Question[];
  loading: boolean;
  emptyMessage?: string;
}

export const PracticeEngine: React.FC<PracticeEngineProps> = ({
  questions,
  loading,
  emptyMessage = 'No questions found for the selected filter.',
}) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [index, setIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [numericalInput, setNumericalInput] = useState('');
  const [evaluation, setEvaluation] = useState<PracticeEvaluation | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setIndex(0);
    setSelectedOptions([]);
    setNumericalInput('');
    setEvaluation(null);
  }, [questions]);

  useEffect(() => {
    if (!supabase || !user) return;
    supabase
      .from('bookmarks')
      .select('question_id')
      .eq('user_id', user.id)
      .then(({ data }) => {
        if (data) {
          setBookmarkedIds(new Set(data.map((b: { question_id: string }) => b.question_id)));
        }
      });
  }, [user]);

  if (loading) {
    return (
      <div className="card">
        <div className="skeleton" style={{ height: '1.5rem', width: '40%', marginBottom: '1rem' }} />
        <div className="skeleton" style={{ height: '4rem', width: '100%' }} />
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
        <p style={{ margin: 0 }}>{emptyMessage}</p>
      </div>
    );
  }

  const current = questions[index];
  const isBookmarked = bookmarkedIds.has(current.id);

  const toggleOption = (label: string) => {
    if (evaluation) return;
    if (current.question_type === 'mcq_single') {
      setSelectedOptions([label]);
    } else {
      setSelectedOptions((prev) =>
        prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
      );
    }
  };

  const handleCheckAnswer = async () => {
    if (!supabase) return;
    setEvaluating(true);
    const { data, error } = await supabase.rpc('evaluate_practice_answer', {
      p_question_id: current.id,
      p_selected_options: selectedOptions,
      p_numerical_response: numericalInput,
    });
    setEvaluating(false);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setEvaluation(data as PracticeEvaluation);
  };

  const handleToggleBookmark = async () => {
    if (!supabase || !user) return;
    if (isBookmarked) {
      const { error } = await supabase
        .from('bookmarks')
        .delete()
        .eq('user_id', user.id)
        .eq('question_id', current.id);
      if (!error) {
        setBookmarkedIds((prev) => {
          const next = new Set(prev);
          next.delete(current.id);
          return next;
        });
        showToast('Bookmark removed', 'info');
      }
    } else {
      const { error } = await supabase
        .from('bookmarks')
        .insert({ user_id: user.id, question_id: current.id });
      if (!error) {
        setBookmarkedIds((prev) => new Set(prev).add(current.id));
        showToast('Question bookmarked', 'success');
      }
    }
  };

  const goTo = (nextIdx: number) => {
    setIndex(nextIdx);
    setSelectedOptions([]);
    setNumericalInput('');
    setEvaluation(null);
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <strong>Question {index + 1} of {questions.length}</strong>
            <span className="badge badge-neutral">{current.verification_status.replace(/_/g, ' ')}</span>
            {current.exam_year && (
              <span className="badge badge-neutral">
                {current.exam_year} {current.session} {current.shift}
              </span>
            )}
          </div>
          <QuestionTags
            subjectName={current.subject?.name}
            chapterName={current.chapter?.name}
            topic={current.topic}
            difficulty={current.difficulty}
            questionType={current.question_type}
          />
        </div>
        <button
          type="button"
          className={`btn btn-sm ${isBookmarked ? 'btn-primary' : 'btn-secondary'}`}
          onClick={handleToggleBookmark}
        >
          <Bookmark size={14} />
          <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
        </button>
      </div>

      <div style={{ fontSize: '1rem', lineHeight: 1.65 }}>
        <MathText text={current.statement_en} />
        {current.image_url && (
          <div style={{ marginTop: '0.75rem' }}>
            <img
              src={current.image_url}
              alt="Question diagram"
              style={{ maxWidth: '100%', maxHeight: '320px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}
            />
          </div>
        )}
      </div>

      {current.question_type === 'numerical' ? (
        <div className="form-group" style={{ maxWidth: '280px' }}>
          <label htmlFor="practice-num" className="form-label">Numerical Answer</label>
          <input
            id="practice-num"
            type="text"
            inputMode="decimal"
            className="form-input"
            value={numericalInput}
            onChange={(e) => setNumericalInput(e.target.value)}
            disabled={Boolean(evaluation)}
            placeholder="Enter numerical value"
          />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {(current.options ?? [])
            .slice()
            .sort((a, b) => a.display_order - b.display_order)
            .map((opt) => {
              const isSelected = selectedOptions.includes(opt.option_label);
              const isCorrect = evaluation?.correct_option_labels.includes(opt.option_label);
              let borderColor = isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)';
              let bg = isSelected ? 'var(--accent-soft)' : 'var(--bg-surface)';

              if (evaluation) {
                if (isCorrect) {
                  borderColor = 'var(--status-success)';
                  bg = 'var(--status-success-bg)';
                } else if (isSelected && !isCorrect) {
                  borderColor = 'var(--status-danger)';
                  bg = 'var(--status-danger-bg)';
                }
              }

              return (
                <button
                  key={opt.option_label}
                  type="button"
                  onClick={() => toggleOption(opt.option_label)}
                  disabled={Boolean(evaluation)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.75rem',
                    padding: '0.75rem 1rem',
                    borderRadius: 'var(--radius-sm)',
                    border: `1.5px solid ${borderColor}`,
                    backgroundColor: bg,
                    color: 'var(--text-primary)',
                    textAlign: 'left',
                    cursor: evaluation ? 'default' : 'pointer',
                  }}
                >
                  <strong style={{ minWidth: '1.5rem' }}>({opt.option_label})</strong>
                  <div style={{ flex: 1 }}>
                    <MathText text={opt.option_text_en} />
                    {opt.image_url && (
                      <div style={{ marginTop: '0.4rem' }}>
                        <img src={opt.image_url} alt={`Option ${opt.option_label}`} style={{ maxHeight: '140px' }} />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={index === 0}
            onClick={() => goTo(index - 1)}
          >
            <ChevronLeft size={15} /> Previous
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={index >= questions.length - 1}
            onClick={() => goTo(index + 1)}
          >
            Next <ChevronRight size={15} />
          </button>
        </div>

        {!evaluation && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleCheckAnswer}
            disabled={
              evaluating ||
              (current.question_type === 'numerical'
                ? !numericalInput.trim()
                : selectedOptions.length === 0)
            }
          >
            {evaluating ? 'Evaluating...' : 'Submit Answer'}
          </button>
        )}
      </div>

      {evaluation && (
        <div
          className={`alert ${evaluation.is_correct ? 'alert-info' : 'alert-danger'}`}
          style={{ flexDirection: 'column', gap: '0.5rem' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
            {evaluation.is_correct ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            <span>
              {evaluation.is_dropped
                ? 'This question was dropped in the official key.'
                : evaluation.is_correct
                ? 'Correct Answer!'
                : 'Incorrect Answer'}
            </span>
          </div>
          <div>
            <strong>Correct Answer: </strong>
            {current.question_type === 'numerical'
              ? evaluation.numerical_answer ?? 'N/A'
              : evaluation.correct_option_labels.join(', ') || 'N/A'}
          </div>
          {evaluation.explanation_en && (
            <div>
              <strong>Explanation: </strong>
              <MathText text={evaluation.explanation_en} />
            </div>
          )}
          {evaluation.source_reference && (
            <div style={{ fontSize: '0.82rem', opacity: 0.9 }}>
              <strong>Source:</strong> {evaluation.source_reference}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
